import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";

import User from "../models/User.js";
import Post from "../models/Post.js";
import Story from "../models/Story.js";
import Notification from "../models/Notification.js";
import Unsent from "../models/Unsent.js";
import UnsentReply from "../models/UnsentReply.js";
import cloudinary from "../config/cloudinary.js";

// ---------------------------------------------
// HELPERS
// ---------------------------------------------

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;

const getPagination = (query) => {
  const page = Math.max(
    DEFAULT_PAGE,
    Number.parseInt(query.page, 10) || DEFAULT_PAGE,
  );

  const requestedLimit = Number.parseInt(query.limit, 10) || DEFAULT_LIMIT;

  const limit = Math.min(Math.max(requestedLimit, 1), MAX_LIMIT);

  return {
    page,
    limit,
    skip: (page - 1) * limit,
  };
};

const uploadProfileImage = (file) => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "baatein/profile-pictures",
        resource_type: "image",
        transformation: [
          { width: 500, height: 500, crop: "limit" },
          { quality: "auto" },
          { fetch_format: "auto" },
        ],
      },
      (error, result) => {
        if (error) {
          reject(error);
        } else {
          resolve(result);
        }
      },
    );

    stream.end(file.buffer);
  });
};

// Checks whether either user has blocked the other.
// Only retrieves matching documents instead of loading entire block lists.
const isBlockedBetweenUsers = async (userId1, userId2) => {
  const [user1, user2] = await Promise.all([
    User.findOne({
      _id: userId1,
      isDeleted: { $ne: true },
    })
      .select("_id")
      .lean(),

    User.findOne({
      _id: userId2,
      isDeleted: { $ne: true },
    })
      .select("_id")
      .lean(),
  ]);

  if (!user1 || !user2) {
    return true;
  }

  const [user1BlocksUser2, user2BlocksUser1] = await Promise.all([
    User.exists({
      _id: userId1,
      blockedUsers: userId2,
    }),

    User.exists({
      _id: userId2,
      blockedUsers: userId1,
    }),
  ]);

  return Boolean(user1BlocksUser2 || user2BlocksUser1);
};

const getFrontendUrl = () =>
  (process.env.CLIENT_URL || "http://localhost:5173").replace(/\/$/, "");

const getBackendUrl = () =>
  (process.env.BACKEND_URL || "http://localhost:5000").replace(/\/$/, "");

const getCloudinaryPublicId = (imageUrl) => {
  if (!imageUrl) return null;

  try {
    const uploadPart = imageUrl.split("/upload/")[1];

    if (!uploadPart) return null;

    const parts = uploadPart.split("/");
    const versionIndex = parts.findIndex((part) => /^v\d+$/.test(part));

    const pathParts = versionIndex >= 0 ? parts.slice(versionIndex + 1) : parts;

    if (!pathParts.length) return null;

    const lastPart = pathParts[pathParts.length - 1];

    pathParts[pathParts.length - 1] = lastPart.replace(/\.[^.]+$/, "");

    return pathParts.join("/");
  } catch {
    return null;
  }
};

const sendBrevoEmail = async ({ email, subject, htmlContent }) => {
  if (!process.env.BREVO_API_KEY || !process.env.BREVO_SENDER_EMAIL) {
    throw new Error("Brevo email configuration is missing.");
  }

  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      accept: "application/json",
      "api-key": process.env.BREVO_API_KEY,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      sender: {
        name: process.env.BREVO_SENDER_NAME || "Baatein",
        email: process.env.BREVO_SENDER_EMAIL,
      },
      to: [{ email }],
      subject,
      htmlContent,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();

    console.error("Brevo error:", errorText);

    throw new Error("Unable to send verification email.");
  }
};

// ---------------------------------------------
// GET LOGGED-IN USER PROFILE
// ---------------------------------------------

export const getProfile = async (req, res) => {
  try {
    const user = await User.findOne({
      _id: req.user._id,
      isDeleted: { $ne: true },
    })
      .select("-password -blockedUsers -emailChangeTokenHash")
      .lean();

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    return res.status(200).json({ user });
  } catch (error) {
    console.error("Get profile error:", error);

    return res.status(500).json({
      message: "Unable to fetch profile.",
    });
  }
};

// ---------------------------------------------
// CHECK USERNAME AVAILABILITY
// ---------------------------------------------

export const checkUsernameAvailability = async (req, res) => {
  try {
    const username = (req.query.username || "").trim().toLowerCase();

    const usernameRegex = /^[a-z0-9._]{3,30}$/;

    if (!usernameRegex.test(username)) {
      return res.status(400).json({
        available: false,
        message:
          "Username must be 3-30 characters and contain only lowercase letters, numbers, periods, and underscores.",
      });
    }

    const existingUser = await User.exists({
      username,
      _id: { $ne: req.user._id },
      isDeleted: { $ne: true },
    });

    return res.status(200).json({
      available: !existingUser,
      message: existingUser
        ? "This username is already taken."
        : "Username is available.",
    });
  } catch (error) {
    console.error("Username availability error:", error);

    return res.status(500).json({
      available: false,
      message: "Unable to check username availability.",
    });
  }
};

// ---------------------------------------------
// UPDATE PROFILE
// ---------------------------------------------

export const updateProfile = async (req, res) => {
  try {
    const { username, fullName, bio, status } = req.body;

    const updates = {};

    if (username !== undefined) {
      const normalizedUsername = username.trim().toLowerCase();

      const usernameRegex = /^[a-z0-9._]{3,30}$/;

      if (!usernameRegex.test(normalizedUsername)) {
        return res.status(400).json({
          message:
            "Username must be 3-30 characters and contain only lowercase letters, numbers, periods, and underscores.",
        });
      }

      const existingUser = await User.exists({
        username: normalizedUsername,
        _id: { $ne: req.user._id },
        isDeleted: { $ne: true },
      });

      if (existingUser) {
        return res.status(409).json({
          message: "This username is already taken.",
        });
      }

      updates.username = normalizedUsername;
    }

    if (fullName !== undefined) {
      if (typeof fullName !== "string") {
        return res.status(400).json({
          message: "Full name must be a string.",
        });
      }

      const normalizedFullName = fullName.trim();

      if (normalizedFullName.length > 50) {
        return res.status(400).json({
          message: "Full name cannot exceed 50 characters.",
        });
      }

      updates.fullName = normalizedFullName;
    }

    if (bio !== undefined) {
      if (typeof bio !== "string") {
        return res.status(400).json({
          message: "Bio must be a string.",
        });
      }

      const normalizedBio = bio.trim();

      if (normalizedBio.length > 150) {
        return res.status(400).json({
          message: "Bio cannot exceed 150 characters.",
        });
      }

      updates.bio = normalizedBio;
    }

    if (status !== undefined) {
      if (typeof status !== "string") {
        return res.status(400).json({
          message: "Status must be a string.",
        });
      }

      const normalizedStatus = status.trim();

      if (normalizedStatus.length > 60) {
        return res.status(400).json({
          message: "Status cannot exceed 60 characters.",
        });
      }

      updates.status = normalizedStatus;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        message: "No profile changes were provided.",
      });
    }

    const updatedUser = await User.findOneAndUpdate(
      {
        _id: req.user._id,
        isDeleted: { $ne: true },
      },
      { $set: updates },
      {
        new: true,
        runValidators: true,
      },
    ).select("-password -blockedUsers -emailChangeTokenHash");

    if (!updatedUser) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    return res.status(200).json({
      message: "Profile updated successfully.",
      user: updatedUser,
    });
  } catch (error) {
    console.error("Update profile error:", error);

    if (error.code === 11000 && error.keyPattern?.username) {
      return res.status(409).json({
        message: "This username is already taken.",
      });
    }

    return res.status(500).json({
      message: "Unable to update profile.",
    });
  }
};

// ---------------------------------------------
// UPLOAD PROFILE PICTURE
// ---------------------------------------------

export const updateProfilePicture = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        message: "Please select a profile picture.",
      });
    }

    const uploadedImage = await uploadProfileImage(req.file);

    const updatedUser = await User.findOneAndUpdate(
      {
        _id: req.user._id,
        isDeleted: { $ne: true },
      },
      {
        $set: {
          profilePicture: uploadedImage.secure_url,
        },
      },
      { new: true },
    ).select("-password -blockedUsers -emailChangeTokenHash");

    if (!updatedUser) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    return res.status(200).json({
      message: "Profile picture updated successfully.",
      user: updatedUser,
    });
  } catch (error) {
    console.error("Profile picture upload error:", error);

    return res.status(500).json({
      message: "Unable to upload profile picture.",
    });
  }
};

// ---------------------------------------------
// REMOVE PROFILE PICTURE
// ---------------------------------------------

export const removeProfilePicture = async (req, res) => {
  try {
    const updatedUser = await User.findOneAndUpdate(
      {
        _id: req.user._id,
        isDeleted: { $ne: true },
      },
      {
        $set: { profilePicture: "" },
      },
      { new: true },
    ).select("-password -blockedUsers -emailChangeTokenHash");

    if (!updatedUser) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    return res.status(200).json({
      message: "Profile picture removed successfully.",
      user: updatedUser,
    });
  } catch (error) {
    console.error("Remove profile picture error:", error);

    return res.status(500).json({
      message: "Unable to remove profile picture.",
    });
  }
};

// ---------------------------------------------
// REQUEST EMAIL CHANGE
// ---------------------------------------------

export const requestEmailChange = async (req, res) => {
  try {
    const { email, currentPassword } = req.body;

    if (!email || !currentPassword) {
      return res.status(400).json({
        message: "New email and current password are required.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(normalizedEmail)) {
      return res.status(400).json({
        message: "Please enter a valid email address.",
      });
    }

    const user = await User.findOne({
      _id: req.user._id,
      isDeleted: { $ne: true },
    });

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    const passwordMatches = await bcrypt.compare(
      currentPassword,
      user.password,
    );

    if (!passwordMatches) {
      return res.status(400).json({
        message: "Your current password is incorrect.",
      });
    }

    if (normalizedEmail === user.email) {
      return res.status(400).json({
        message: "This is already your current email address.",
      });
    }

    const existingUser = await User.exists({
      email: normalizedEmail,
      _id: { $ne: user._id },
      isDeleted: { $ne: true },
    });

    if (existingUser) {
      return res.status(409).json({
        message: "This email address is already in use.",
      });
    }

    const token = crypto.randomBytes(32).toString("hex");

    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");

    user.pendingEmail = normalizedEmail;
    user.emailChangeTokenHash = tokenHash;
    user.emailChangeExpiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await user.save();

    const verificationLink = `${getBackendUrl()}/api/users/settings/verify-email/${token}`;

    try {
      await sendBrevoEmail({
        email: normalizedEmail,
        subject: "Verify your new Baatein email address",
        htmlContent: `
          <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:24px;color:#222">
            <h2>Verify your new email address</h2>
            <p>You requested to change the email address associated with your Baatein account.</p>
            <p>Click the button below to confirm this change.</p>
            <a href="${verificationLink}" style="display:inline-block;padding:12px 22px;background:#315efb;color:#fff;text-decoration:none;border-radius:8px">
              Verify email address
            </a>
            <p>This link expires in 15 minutes.</p>
            <p>If you did not request this change, you can ignore this email.</p>
          </div>
        `,
      });
    } catch (emailError) {
      user.pendingEmail = null;
      user.emailChangeTokenHash = null;
      user.emailChangeExpiresAt = null;

      await user.save();

      throw emailError;
    }

    return res.status(200).json({
      message: "A verification link has been sent to your new email address.",
      pendingEmail: normalizedEmail,
    });
  } catch (error) {
    console.error("Request email change error:", error);

    return res.status(500).json({
      message: error.message || "Unable to send the verification email.",
    });
  }
};

// ---------------------------------------------
// VERIFY EMAIL CHANGE
// ---------------------------------------------

export const verifyEmailChange = async (req, res) => {
  const verificationUrl = (status) =>
    `${getFrontendUrl()}/email-verification?status=${status}`;

  try {
    const { token } = req.params;

    if (!token) {
      return res.redirect(verificationUrl("invalid"));
    }

    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");

    const user = await User.findOne({
      emailChangeTokenHash: tokenHash,
      emailChangeExpiresAt: { $gt: new Date() },
      isDeleted: { $ne: true },
    });

    if (!user || !user.pendingEmail) {
      return res.redirect(verificationUrl("invalid"));
    }

    const existingUser = await User.exists({
      email: user.pendingEmail,
      _id: { $ne: user._id },
      isDeleted: { $ne: true },
    });

    if (existingUser) {
      return res.redirect(verificationUrl("invalid"));
    }

    user.email = user.pendingEmail;
    user.pendingEmail = null;
    user.emailChangeTokenHash = null;
    user.emailChangeExpiresAt = null;

    await user.save();

    return res.redirect(verificationUrl("success"));
  } catch (error) {
    console.error("Verify email change error:", error);

    return res.redirect(verificationUrl("invalid"));
  }
};

// ---------------------------------------------
// UPDATE OR REMOVE PHONE NUMBER
// ---------------------------------------------

export const updatePhoneNumber = async (req, res) => {
  try {
    const phoneNumber = (req.body.phoneNumber || "").trim();

    if (phoneNumber) {
      const phoneRegex = /^\+?[0-9]{7,15}$/;

      if (!phoneRegex.test(phoneNumber)) {
        return res.status(400).json({
          message:
            "Enter a valid phone number containing 7 to 15 digits. You may include a leading +.",
        });
      }
    }

    const user = await User.findOneAndUpdate(
      {
        _id: req.user._id,
        isDeleted: { $ne: true },
      },
      {
        $set: { phoneNumber },
      },
      {
        new: true,
        runValidators: true,
      },
    ).select("-password -blockedUsers -emailChangeTokenHash");

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    return res.status(200).json({
      message: phoneNumber
        ? "Phone number updated successfully. It has not been SMS-verified."
        : "Phone number removed successfully.",
      user,
    });
  } catch (error) {
    console.error("Update phone number error:", error);

    return res.status(500).json({
      message: "Unable to update phone number.",
    });
  }
};

// ---------------------------------------------
// DELETE ACCOUNT
// Keeps conversations and messages.
// Anonymizes the user record so message references remain valid.
// ---------------------------------------------

export const deleteAccount = async (req, res) => {
  try {
    const { password, confirmation } = req.body;

    if (!password || confirmation !== "DELETE") {
      return res.status(400).json({
        message: 'Enter your password and type "DELETE" to confirm.',
      });
    }

    const user = await User.findOne({
      _id: req.user._id,
      isDeleted: { $ne: true },
    });

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    const passwordMatches = await bcrypt.compare(password, user.password);

    if (!passwordMatches) {
      return res.status(400).json({
        message: "Your password is incorrect.",
      });
    }

    const userId = user._id;
    const userIdString = userId.toString();

    // Fetch only the information needed for cleanup.
    const [posts, stories, unsentMessages, authoredReplies] = await Promise.all(
      [
        Post.find({ user: userId }).select("publicId mediaType").lean(),

        Story.find({ user: userId }).select("publicId mediaType").lean(),

        Unsent.find({ author: userId }).select("_id").lean(),

        UnsentReply.find({ author: userId }).distinct("unsent"),
      ],
    );

    const unsentIds = unsentMessages.map((item) => item._id);

    // Delete Cloudinary assets concurrently.
    const cloudinaryDeletions = [];

    for (const post of posts) {
      if (post.publicId) {
        cloudinaryDeletions.push(
          cloudinary.uploader.destroy(post.publicId, {
            resource_type: post.mediaType === "video" ? "video" : "image",
          }),
        );
      }
    }

    for (const story of stories) {
      if (story.publicId) {
        cloudinaryDeletions.push(
          cloudinary.uploader.destroy(story.publicId, {
            resource_type: story.mediaType === "video" ? "video" : "image",
          }),
        );
      }
    }

    const profilePicturePublicId = getCloudinaryPublicId(user.profilePicture);

    if (profilePicturePublicId) {
      cloudinaryDeletions.push(
        cloudinary.uploader.destroy(profilePicturePublicId, {
          resource_type: "image",
        }),
      );
    }

    const cloudinaryResults = await Promise.allSettled(cloudinaryDeletions);

    cloudinaryResults.forEach((result) => {
      if (result.status === "rejected") {
        console.error(
          "Cloudinary cleanup error during account deletion:",
          result.reason,
        );
      }
    });

    // Remove this user's content and references.
    await Promise.all([
      Post.deleteMany({ user: userId }),

      Post.updateMany(
        {
          $or: [{ likes: userId }, { "comments.user": userId }],
        },
        {
          $pull: {
            likes: userId,
            comments: { user: userId },
          },
        },
      ),

      Story.deleteMany({ user: userId }),

      Story.updateMany(
        { "viewers.user": userId },
        {
          $pull: {
            viewers: { user: userId },
          },
        },
      ),

      Notification.deleteMany({
        $or: [{ recipient: userId }, { sender: userId }],
      }),

      User.updateMany(
        {
          _id: { $ne: userId },
          $or: [
            { followers: userId },
            { following: userId },
            { blockedUsers: userId },
          ],
        },
        {
          $pull: {
            followers: userId,
            following: userId,
            blockedUsers: userId,
          },
        },
      ),
    ]);

    // Delete replies belonging to the user's own Unsent messages
    // and replies authored by the user elsewhere.
    await UnsentReply.deleteMany({
      $or: [{ unsent: { $in: unsentIds } }, { author: userId }],
    });

    // Delete the user's own Unsent messages.
    await Unsent.deleteMany({ author: userId });

    // Remove the user's reactions only from affected Unsent messages.
    await Unsent.updateMany(
      { "reactions.user": userId },
      {
        $pull: {
          reactions: { user: userId },
        },
      },
    );

    // Recalculate reply counts only for messages affected by deleted replies.
    const affectedUnsentIds = authoredReplies.filter(
      (id) => !unsentIds.some((ownId) => ownId.equals(id)),
    );

    if (affectedUnsentIds.length > 0) {
      const replyCounts = await UnsentReply.aggregate([
        {
          $match: {
            unsent: { $in: affectedUnsentIds },
          },
        },
        {
          $group: {
            _id: "$unsent",
            count: { $sum: 1 },
          },
        },
      ]);

      const replyCountMap = new Map(
        replyCounts.map((item) => [item._id.toString(), item.count]),
      );

      const bulkOperations = affectedUnsentIds.map((unsentId) => ({
        updateOne: {
          filter: { _id: unsentId },
          update: {
            $set: {
              replyCount: replyCountMap.get(unsentId.toString()) || 0,
            },
          },
        },
      }));

      if (bulkOperations.length > 0) {
        await Unsent.bulkWrite(bulkOperations);
      }
    }

    // Keep the User document because conversations and messages
    // still reference its ObjectId.
    const deletedIdentifier = `deleted_${userIdString}`;

    user.username = deletedIdentifier;
    user.email = `${deletedIdentifier}@deleted.baatein.invalid`;
    user.password = crypto.randomBytes(48).toString("hex");

    user.fullName = "Deleted Account";
    user.profilePicture = "";
    user.bio = "";
    user.status = "";
    user.phoneNumber = "";

    user.pendingEmail = null;
    user.emailChangeTokenHash = null;
    user.emailChangeExpiresAt = null;

    user.followers = [];
    user.following = [];
    user.blockedUsers = [];

    user.lastSeen = null;
    user.isDeleted = true;
    user.deletedAt = new Date();

    await user.save();

    res.clearCookie("token", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    });

    return res.status(200).json({
      message: "Your account has been permanently deleted.",
    });
  } catch (error) {
    console.error("Delete account error:", error);

    return res.status(500).json({
      message: "Unable to delete your account. Please try again.",
    });
  }
};

// ---------------------------------------------
// GET ALL USERS
// Supports pagination: ?page=1&limit=20
// ---------------------------------------------

export const getUsers = async (req, res) => {
  try {
    const currentUserId = req.user._id;

    const { page, limit, skip } = getPagination(req.query);

    const currentUser = await User.findOne({
      _id: currentUserId,
      isDeleted: { $ne: true },
    })
      .select("blockedUsers")
      .lean();

    if (!currentUser) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    const blockedUserIds = currentUser.blockedUsers || [];

    const filter = {
      isDeleted: { $ne: true },
      "privacySettings.hideFromSearch": { $ne: true },
      _id: {
        $ne: currentUserId,
        $nin: blockedUserIds,
      },
      blockedUsers: {
        $ne: currentUserId,
      },
    };

    const [users, totalUsers] = await Promise.all([
      User.find(filter)
        .select(
          "-password -blockedUsers -emailChangeTokenHash -privacySettings -closeFriends -restrictedUsers -hiddenWords -followRequests",
        )
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),

      User.countDocuments(filter),
    ]);

    return res.status(200).json({
      users,
      pagination: {
        page,
        limit,
        total: totalUsers,
        totalPages: Math.ceil(totalUsers / limit),
        hasNextPage: skip + users.length < totalUsers,
        hasPreviousPage: page > 1,
      },
    });
  } catch (error) {
    console.error("Get users error:", error);

    return res.status(500).json({
      message: "Unable to fetch users.",
    });
  }
};

// ---------------------------------------------
// GET FOLLOWERS OR FOLLOWING LIST
// Supports pagination: ?type=followers&page=1&limit=20
// ---------------------------------------------

export const getFollowList = async (req, res) => {
  try {
    const { id } = req.params;
    const { type } = req.query;
    const currentUserId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid user ID.",
      });
    }

    if (!["followers", "following"].includes(type)) {
      return res.status(400).json({
        message: "Invalid follow list type.",
      });
    }

    const { page, limit, skip } = getPagination(req.query);

    // Check whether the target account exists and read its privacy settings.
    const targetUser = await User.findOne({
      _id: id,
      isDeleted: { $ne: true },
    })
      .select("privacySettings")
      .lean();

    if (!targetUser) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    if (String(id) !== String(currentUserId)) {
      const [isFollower, blocked] = await Promise.all([
        User.exists({
          _id: id,
          followers: currentUserId,
        }),

        isBlockedBetweenUsers(currentUserId, id),
      ]);

      const hidden =
        type === "followers"
          ? targetUser.privacySettings?.hideFollowersList
          : targetUser.privacySettings?.hideFollowingList;

      if (
        hidden ||
        (targetUser.privacySettings?.privateAccount && !isFollower)
      ) {
        return res.status(403).json({
          message: "This follow list is private.",
        });
      }

      if (blocked) {
        return res.status(404).json({
          message: "User not found.",
        });
      }
    }

    // Fetch only the requested page of relationship IDs.
    // The full relationship array is not loaded into application memory.
    const relationshipResult = await User.aggregate([
      {
        $match: {
          _id: new mongoose.Types.ObjectId(id),
          isDeleted: { $ne: true },
        },
      },
      {
        $project: {
          userIds: {
            $slice: [{ $ifNull: [`$${type}`, []] }, skip, limit],
          },
          total: {
            $size: {
              $ifNull: [`$${type}`, []],
            },
          },
        },
      },
    ]);

    if (!relationshipResult.length) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    const { userIds, total } = relationshipResult[0];

    const currentUser = await User.findById(currentUserId)
      .select("blockedUsers")
      .lean();

    const blockedIds = currentUser?.blockedUsers || [];

    const filter = {
      isDeleted: { $ne: true },
      _id: {
        $in: userIds,
        $nin: blockedIds,
      },
      blockedUsers: {
        $ne: currentUserId,
      },
    };

    const users = await User.find(filter)
      .select("_id username fullName profilePicture")
      .lean();

    return res.status(200).json({
      users,
      count: users.length,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNextPage: skip + userIds.length < total,
        hasPreviousPage: page > 1,
      },
    });
  } catch (error) {
    console.error("Get follow list error:", error);

    return res.status(500).json({
      message: "Unable to fetch follow list.",
    });
  }
};

// ---------------------------------------------
// GET OTHER USER PROFILE
// ---------------------------------------------

export const getUserById = async (req, res) => {
  try {
    const { id } = req.params;
    const currentUserId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid user ID.",
      });
    }

    if (id.toString() === currentUserId.toString()) {
      return res.status(400).json({
        message: "Use your own profile endpoint.",
      });
    }

    const user = await User.findOne({
      _id: id,
      isDeleted: { $ne: true },
    })
      .select("-password -blockedUsers -emailChangeTokenHash")
      .lean();

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    const [blocked, isFollower] = await Promise.all([
      isBlockedBetweenUsers(currentUserId, id),

      User.exists({
        _id: id,
        followers: currentUserId,
      }),
    ]);

    if (blocked) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    if (user.privacySettings?.privateAccount && !isFollower) {
      return res.status(403).json({
        message: "This account is private.",
      });
    }

    // Remove private fields before returning the public profile.
    delete user.privacySettings;
    delete user.closeFriends;
    delete user.restrictedUsers;
    delete user.hiddenWords;
    delete user.followRequests;

    return res.status(200).json({ user });
  } catch (error) {
    console.error("Get user profile error:", error);

    return res.status(500).json({
      message: "Unable to fetch user profile.",
    });
  }
};
