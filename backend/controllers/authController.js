import User from "../models/User.js";
import OtpVerification from "../models/OtpVerification.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import sendBrevoEmail from "../utils/sendBrevoEmail.js";

// ---------------------------------------------
// CONFIGURATION
// ---------------------------------------------

const OTP_EXPIRY_MS = 5 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const RESEND_WINDOW_MS = 2 * 60 * 1000;
const MAX_RESENDS = 2;
const MAX_OTP_ATTEMPTS = 5;
const RESET_GRANT_EXPIRY_MS = 10 * 60 * 1000;

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

// ---------------------------------------------
// HELPERS
// ---------------------------------------------

const generateToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: "7d" });
};

const getSafeUser = (user) => {
  const userData = user.toObject();
  delete userData.password;
  return userData;
};

const normalizeEmail = (email) => {
  return email.trim().toLowerCase();
};

const generateOtp = () => {
  return crypto.randomInt(100000, 1000000).toString();
};

const hashValue = (value) => {
  return crypto
    .createHmac("sha256", process.env.JWT_SECRET)
    .update(value)
    .digest("hex");
};

const compareHashes = (hash1, hash2) => {
  if (!hash1 || !hash2) return false;

  const first = Buffer.from(hash1, "hex");
  const second = Buffer.from(hash2, "hex");

  if (first.length !== second.length) return false;

  return crypto.timingSafeEqual(first, second);
};

// ---------------------------------------------
// SEND OTP EMAIL
// ---------------------------------------------

const sendOtpEmail = async ({ email, otp, purpose }) => {
  const isSignup = purpose === "signup";

  const subject = isSignup
    ? "Verify your Baatein email address"
    : "Your Baatein password reset code";

  const heading = isSignup ? "Email verification" : "Password reset";

  const message = isSignup
    ? "Use the following code to verify your email address and complete your Baatein registration."
    : "Use the following code to verify your password reset request.";

  const htmlContent = `
    <div style="font-family:Arial,sans-serif;max-width:500px;margin:auto;padding:24px;color:#222;">
      <h2 style="color:#315efb;">${heading}</h2>

      <p>${message}</p>

      <div style="font-size:32px;font-weight:bold;letter-spacing:8px;padding:20px 0;color:#315efb;">
        ${otp}
      </div>

      <p>This code expires in 5 minutes.</p>

      <p>If you did not request this code, you can ignore this email.</p>

      <p style="color:#777;font-size:12px;">Baatein Security Team</p>
    </div>
  `;

  await sendBrevoEmail({
    email,
    subject,
    htmlContent,
  });
};

// ---------------------------------------------
// CREATE OTP CHALLENGE
// ---------------------------------------------

const createOtpChallenge = async ({ user, purpose }) => {
  const otp = generateOtp();

  const challenge = await OtpVerification.findOneAndUpdate(
    {
      userId: user._id,
      purpose,
    },
    {
      $set: {
        email: user.email,
        otpHash: hashValue(otp),
        expiresAt: new Date(Date.now() + OTP_EXPIRY_MS),
        attempts: 0,
        resendCount: 0,
        resendWindowStartedAt: new Date(),
        lastSentAt: new Date(),
        verifiedAt: null,
        resetGrantHash: null,
        resetGrantExpiresAt: null,
      },
    },
    {
      new: true,
      upsert: true,
      runValidators: true,
    },
  );

  try {
    await sendOtpEmail({
      email: user.email,
      otp,
      purpose,
    });
  } catch (error) {
    await OtpVerification.deleteOne({
      _id: challenge._id,
    });

    throw error;
  }

  return challenge;
};

// ---------------------------------------------
// RESEND OTP CHALLENGE
// ---------------------------------------------

const resendOtpChallenge = async ({ user, purpose }) => {
  const challenge = await OtpVerification.findOne({
    userId: user._id,
    purpose,
  });

  if (!challenge || challenge.expiresAt <= new Date() || challenge.verifiedAt) {
    return {
      error: "NO_ACTIVE_CHALLENGE",
    };
  }

  const now = Date.now();

  if (now - challenge.lastSentAt.getTime() < RESEND_COOLDOWN_MS) {
    return {
      error: "COOLDOWN",
      retryAfter: Math.ceil(
        (RESEND_COOLDOWN_MS - (now - challenge.lastSentAt.getTime())) / 1000,
      ),
    };
  }

  if (now - challenge.resendWindowStartedAt.getTime() >= RESEND_WINDOW_MS) {
    challenge.resendCount = 0;
    challenge.resendWindowStartedAt = new Date(now);
  }

  if (challenge.resendCount >= MAX_RESENDS) {
    return {
      error: "RESEND_LIMIT",
    };
  }

  const otp = generateOtp();

  challenge.otpHash = hashValue(otp);
  challenge.expiresAt = new Date(now + OTP_EXPIRY_MS);
  challenge.attempts = 0;
  challenge.resendCount += 1;
  challenge.lastSentAt = new Date(now);

  await challenge.save();

  await sendOtpEmail({
    email: user.email,
    otp,
    purpose,
  });

  return {
    success: true,
  };
};

// ---------------------------------------------
// VERIFY OTP
// ---------------------------------------------

const verifyOtpChallenge = async ({ challenge, otp }) => {
  if (typeof otp !== "string" || !/^\d{6}$/.test(otp)) {
    return {
      error: "INVALID_OTP",
    };
  }

  const now = new Date();

  if (
    challenge.expiresAt <= now ||
    challenge.attempts >= MAX_OTP_ATTEMPTS ||
    challenge.verifiedAt
  ) {
    return {
      error: "EXPIRED_OR_LIMIT_REACHED",
    };
  }

  const submittedHash = hashValue(otp);

  if (!compareHashes(challenge.otpHash, submittedHash)) {
    const updatedChallenge = await OtpVerification.findOneAndUpdate(
      {
        _id: challenge._id,
        expiresAt: { $gt: now },
        attempts: { $lt: MAX_OTP_ATTEMPTS },
        verifiedAt: null,
      },
      {
        $inc: { attempts: 1 },
      },
      {
        new: true,
      },
    );

    return {
      error: "INVALID_OTP",
      attemptsRemaining: updatedChallenge
        ? MAX_OTP_ATTEMPTS - updatedChallenge.attempts
        : 0,
    };
  }

  return {
    success: true,
  };
};

// ---------------------------------------------
// REGISTER USER - SEND SIGNUP OTP
// ---------------------------------------------

export const signup = async (req, res) => {
  try {
    let { username, email, password } = req.body;

    if (
      typeof username !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string" ||
      !username.trim() ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        message: "Username, email, and password are required.",
      });
    }

    username = username.trim().toLowerCase();
    email = normalizeEmail(email);

    const usernameRegex = /^[a-z0-9._]{3,30}$/;

    if (!usernameRegex.test(username)) {
      return res.status(400).json({
        message:
          "Username must be 3-30 characters and contain only letters, numbers, periods, and underscores.",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: "Password must contain at least 6 characters.",
      });
    }

    const existingUsername = await User.findOne({
      username,
      isDeleted: false,
    });

    if (existingUsername) {
      return res.status(409).json({
        message: "This username is already taken. Please choose another.",
      });
    }

    const existingEmail = await User.findOne({
      email,
    });

    if (existingEmail) {
      if (!existingEmail.isDeleted && existingEmail.emailVerified === false) {
        return res.status(409).json({
          message:
            "Registration is already pending for this email. Please request a new verification code.",
          requiresVerification: true,
          email,
        });
      }

      return res.status(409).json({
        message: "An account with this email already exists.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = await User.create({
      username,
      email,
      password: hashedPassword,
      emailVerified: false,
    });

    await createOtpChallenge({
      user: newUser,
      purpose: "signup",
    });

    // No authentication cookie or token is issued before verification.

    return res.status(201).json({
      message: "Verification code sent to your email.",
      requiresOtp: true,
      email: newUser.email,
    });
  } catch (error) {
    console.error("Signup error:", error);

    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern || {})[0];

      return res.status(409).json({
        message:
          field === "username"
            ? "This username is already taken. Please choose another."
            : "An account with this email already exists.",
      });
    }

    return res.status(500).json({
      message: "Unable to complete registration. Please try again.",
    });
  }
};

// ---------------------------------------------
// RESEND SIGNUP OTP
// ---------------------------------------------

export const resendSignupOtp = async (req, res) => {
  try {
    const { email } = req.body;

    if (typeof email !== "string" || !email.trim()) {
      return res.status(400).json({
        message: "Email is required.",
      });
    }

    const user = await User.findOne({
      email: normalizeEmail(email),
      isDeleted: false,
      emailVerified: false,
    });

    if (!user) {
      return res.status(400).json({
        message: "No pending registration was found for this email.",
      });
    }

    let result = await resendOtpChallenge({
      user,
      purpose: "signup",
    });

    if (result.error === "NO_ACTIVE_CHALLENGE") {
      await createOtpChallenge({
        user,
        purpose: "signup",
      });

      result = {
        success: true,
      };
    }

    if (result.error === "COOLDOWN") {
      return res.status(429).json({
        message: "Please wait before requesting another code.",
        retryAfter: result.retryAfter,
      });
    }

    if (result.error === "RESEND_LIMIT") {
      return res.status(429).json({
        message: "You have reached the resend limit. Please try again later.",
      });
    }

    return res.status(200).json({
      message: "A new verification code has been sent.",
    });
  } catch (error) {
    console.error("Resend signup OTP error:", error.message);

    return res.status(500).json({
      message: "Unable to resend verification code.",
    });
  }
};

// ---------------------------------------------
// VERIFY SIGNUP OTP
// ---------------------------------------------

export const verifySignupOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (typeof email !== "string" || !email.trim() || typeof otp !== "string") {
      return res.status(400).json({
        message: "Email and verification code are required.",
      });
    }

    const normalizedEmail = normalizeEmail(email);

    const user = await User.findOne({
      email: normalizedEmail,
      isDeleted: false,
      emailVerified: false,
    });

    if (!user) {
      return res.status(400).json({
        message: "Invalid or expired verification request.",
      });
    }

    const challenge = await OtpVerification.findOne({
      userId: user._id,
      email: normalizedEmail,
      purpose: "signup",
    });

    if (!challenge) {
      return res.status(400).json({
        message: "Invalid or expired verification code.",
      });
    }

    const result = await verifyOtpChallenge({
      challenge,
      otp,
    });

    if (!result.success) {
      return res.status(400).json({
        message:
          result.error === "EXPIRED_OR_LIMIT_REACHED"
            ? "Verification code expired or maximum attempts reached."
            : "Incorrect verification code.",
        attemptsRemaining: result.attemptsRemaining ?? 0,
      });
    }

    // Atomically consume the OTP to prevent reuse.
    const consumedChallenge = await OtpVerification.findOneAndDelete({
      _id: challenge._id,
      otpHash: hashValue(otp),
      expiresAt: { $gt: new Date() },
      attempts: { $lt: MAX_OTP_ATTEMPTS },
      verifiedAt: null,
    });

    if (!consumedChallenge) {
      return res.status(400).json({
        message: "Verification code is invalid or has already been used.",
      });
    }

    user.emailVerified = true;
    await user.save();

    const token = generateToken(user._id);

    res.cookie("token", token, cookieOptions);

    return res.status(200).json({
      message: "Email verified and registration completed successfully.",
      token,
      user: getSafeUser(user),
    });
  } catch (error) {
    console.error("Verify signup OTP error:", error.message);

    return res.status(500).json({
      message: "Unable to verify your email. Please try again.",
    });
  }
};

// ---------------------------------------------
// LOGIN - EMAIL AND PASSWORD ONLY
// ---------------------------------------------

export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== "string" ||
      !email.trim() ||
      typeof password !== "string" ||
      !password
    ) {
      return res.status(400).json({
        message: "Email and password are required.",
      });
    }

    const user = await User.findOne({
      email: normalizeEmail(email),
    });

    if (!user || user.isDeleted) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    const isPasswordCorrect = await bcrypt.compare(password, user.password);

    if (!isPasswordCorrect) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    if (user.emailVerified === false) {
      return res.status(403).json({
        message: "Please verify your email before logging in.",
        requiresVerification: true,
        email: user.email,
      });
    }

    const token = generateToken(user._id);

    res.cookie("token", token, cookieOptions);

    return res.status(200).json({
      message: "Login successful.",
      token,
      user: getSafeUser(user),
    });
  } catch (error) {
    console.error("Login error:", error.message);

    return res.status(500).json({
      message: "Server error during login.",
    });
  }
};

// ---------------------------------------------
// FORGOT PASSWORD - SEND OTP
// ---------------------------------------------

export const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    if (typeof email !== "string" || !email.trim()) {
      return res.status(400).json({
        message: "Email is required.",
      });
    }

    const user = await User.findOne({
      email: normalizeEmail(email),
      isDeleted: false,
    });

    if (user) {
      await createOtpChallenge({
        user,
        purpose: "password-reset",
      });
    }

    return res.status(200).json({
      message:
        "If an account exists with this email, a password reset code will be sent.",
    });
  } catch (error) {
    console.error("Forgot password error:", error.message);

    return res.status(500).json({
      message: "Unable to process your password reset request.",
    });
  }
};

// ---------------------------------------------
// RESEND PASSWORD RESET OTP
// ---------------------------------------------

export const resendPasswordResetOtp = async (req, res) => {
  try {
    const { email } = req.body;

    if (typeof email !== "string" || !email.trim()) {
      return res.status(400).json({
        message: "Email is required.",
      });
    }

    const user = await User.findOne({
      email: normalizeEmail(email),
      isDeleted: false,
    });

    if (!user) {
      return res.status(200).json({
        message: "If an active reset request exists, a new code will be sent.",
      });
    }

    const result = await resendOtpChallenge({
      user,
      purpose: "password-reset",
    });

    if (result.error === "COOLDOWN") {
      return res.status(429).json({
        message: "Please wait before requesting another code.",
        retryAfter: result.retryAfter,
      });
    }

    if (result.error === "RESEND_LIMIT") {
      return res.status(429).json({
        message: "You have reached the resend limit. Please try again later.",
      });
    }

    if (result.error === "NO_ACTIVE_CHALLENGE") {
      return res.status(400).json({
        message: "Your reset request has expired. Please start again.",
      });
    }

    return res.status(200).json({
      message: "A new verification code has been sent.",
    });
  } catch (error) {
    console.error("Resend password OTP error:", error.message);

    return res.status(500).json({
      message: "Unable to resend verification code.",
    });
  }
};

// ---------------------------------------------
// VERIFY PASSWORD RESET OTP
// ---------------------------------------------

export const verifyPasswordResetOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (typeof email !== "string" || !email.trim() || typeof otp !== "string") {
      return res.status(400).json({
        message: "Email and verification code are required.",
      });
    }

    const normalizedEmail = normalizeEmail(email);

    const user = await User.findOne({
      email: normalizedEmail,
      isDeleted: false,
    });

    if (!user) {
      return res.status(400).json({
        message: "Invalid or expired verification code.",
      });
    }

    const challenge = await OtpVerification.findOne({
      userId: user._id,
      email: normalizedEmail,
      purpose: "password-reset",
    });

    if (!challenge) {
      return res.status(400).json({
        message: "Invalid or expired verification code.",
      });
    }

    const result = await verifyOtpChallenge({
      challenge,
      otp,
    });

    if (!result.success) {
      return res.status(400).json({
        message:
          result.error === "EXPIRED_OR_LIMIT_REACHED"
            ? "Verification code expired or maximum attempts reached."
            : "Incorrect verification code.",
        attemptsRemaining: result.attemptsRemaining ?? 0,
      });
    }

    const resetGrant = crypto.randomBytes(32).toString("hex");
    const resetGrantHash = hashValue(resetGrant);
    const resetGrantExpiresAt = new Date(Date.now() + RESET_GRANT_EXPIRY_MS);

    const verifiedChallenge = await OtpVerification.findOneAndUpdate(
      {
        _id: challenge._id,
        otpHash: hashValue(otp),
        expiresAt: { $gt: new Date() },
        attempts: { $lt: MAX_OTP_ATTEMPTS },
        verifiedAt: null,
      },
      {
        $set: {
          verifiedAt: new Date(),
          resetGrantHash,
          resetGrantExpiresAt,
          expiresAt: resetGrantExpiresAt,
        },
      },
      {
        new: true,
      },
    );

    if (!verifiedChallenge) {
      return res.status(400).json({
        message: "Verification code is invalid or has already been used.",
      });
    }

    return res.status(200).json({
      message: "Verification successful. You can now reset your password.",
      resetToken: resetGrant,
      resetTokenExpiresIn: RESET_GRANT_EXPIRY_MS / 1000,
    });
  } catch (error) {
    console.error("Verify reset OTP error:", error.message);

    return res.status(500).json({
      message: "Unable to verify password reset code.",
    });
  }
};

// ---------------------------------------------
// RESET PASSWORD
// ---------------------------------------------

export const resetPassword = async (req, res) => {
  try {
    const { email, resetToken, newPassword } = req.body;

    if (
      typeof email !== "string" ||
      !email.trim() ||
      typeof resetToken !== "string" ||
      !resetToken ||
      typeof newPassword !== "string" ||
      !newPassword
    ) {
      return res.status(400).json({
        message: "Email, reset token, and new password are required.",
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        message: "Password must contain at least 6 characters.",
      });
    }

    const user = await User.findOne({
      email: normalizeEmail(email),
      isDeleted: false,
    });

    if (!user) {
      return res.status(400).json({
        message: "Invalid or expired password reset request.",
      });
    }

    const challenge = await OtpVerification.findOne({
      userId: user._id,
      email: user.email,
      purpose: "password-reset",
      verifiedAt: { $ne: null },
      resetGrantExpiresAt: { $gt: new Date() },
    });

    if (!challenge) {
      return res.status(400).json({
        message: "Invalid or expired password reset request.",
      });
    }

    const submittedGrantHash = hashValue(resetToken);

    if (!compareHashes(challenge.resetGrantHash, submittedGrantHash)) {
      return res.status(400).json({
        message: "Invalid or expired password reset request.",
      });
    }

    // Consume the grant before changing the password.
    const consumedGrant = await OtpVerification.findOneAndDelete({
      _id: challenge._id,
      resetGrantHash: submittedGrantHash,
      resetGrantExpiresAt: { $gt: new Date() },
      verifiedAt: { $ne: null },
    });

    if (!consumedGrant) {
      return res.status(400).json({
        message: "Invalid or expired password reset request.",
      });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();

    res.clearCookie("token", cookieOptions);

    return res.status(200).json({
      message: "Password reset successfully. Please log in again.",
    });
  } catch (error) {
    console.error("Reset password error:", error.message);

    return res.status(500).json({
      message: "Unable to reset password.",
    });
  }
};

// ---------------------------------------------
// LOGOUT USER
// ---------------------------------------------

export const logout = (req, res) => {
  res.clearCookie("token", cookieOptions);

  return res.status(200).json({
    message: "Logged out successfully.",
  });
};
