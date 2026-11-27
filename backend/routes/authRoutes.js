import express from "express";

import {
  signup,
  resendSignupOtp,
  verifySignupOtp,
  login,
  logout,
  forgotPassword,
  resendPasswordResetOtp,
  verifyPasswordResetOtp,
  resetPassword,
} from "../controllers/authController.js";

const router = express.Router();

// ---------------------------------------------
// REGISTRATION WITH EMAIL OTP
// ---------------------------------------------

router.post("/signup", signup);

router.post("/signup/resend-otp", resendSignupOtp);

router.post("/signup/verify-otp", verifySignupOtp);

// ---------------------------------------------
// NORMAL LOGIN - NO OTP
// ---------------------------------------------

router.post("/login", login);

// ---------------------------------------------
// PASSWORD RESET WITH OTP
// ---------------------------------------------

router.post("/forgot-password", forgotPassword);

router.post("/forgot-password/resend-otp", resendPasswordResetOtp);

router.post("/forgot-password/verify-otp", verifyPasswordResetOtp);

router.post("/reset-password", resetPassword);

// ---------------------------------------------
// LOGOUT
// ---------------------------------------------

router.post("/logout", logout);

export default router;
