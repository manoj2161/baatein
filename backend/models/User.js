import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      minlength: 3,
      maxlength: 30,
      match: /^[a-z0-9._]+$/,
    },

    fullName: {
      type: String,
      trim: true,
      maxlength: 50,
      default: "",
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    emailVerified: {
      type: Boolean,
      default: true,
    },

    password: {
      type: String,
      required: true,
      minlength: 6,
    },

    phoneNumber: {
      type: String,
      trim: true,
      default: "",
    },

    pendingEmail: {
      type: String,
      lowercase: true,
      trim: true,
      default: null,
    },

    emailChangeTokenHash: {
      type: String,
      default: null,
    },

    emailChangeExpiresAt: {
      type: Date,
      default: null,
    },

    profilePicture: {
      type: String,
      default: "",
    },

    bio: {
      type: String,
      default: "",
      maxlength: 150,
      trim: true,
    },

    status: {
      type: String,
      default: "",
      maxlength: 60,
      trim: true,
    },

    lastSeen: {
      type: Date,
      default: null,
    },

    isDeleted: {
      type: Boolean,
      default: false,
    },

    deletedAt: {
      type: Date,
      default: null,
    },

    followRequests: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],

    followers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    following: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    pushTokens: [
      {
        token: {
          type: String,
          required: true,
        },
        platform: {
          type: String,
          enum: ["android", "ios"],
          default: "android",
        },
        deviceId: {
          type: String,
          default: null,
        },
        updatedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],

    privacySettings: {
      privateAccount: { type: Boolean, default: false },
      hideFollowersList: { type: Boolean, default: false },
      hideFollowingList: { type: Boolean, default: false },
      hideFromSearch: { type: Boolean, default: false },
      showActivityStatus: { type: Boolean, default: true },
      showLastSeen: { type: Boolean, default: true },
      readReceipts: { type: Boolean, default: true },
      typingIndicators: { type: Boolean, default: true },
      whoCanMessage: {
        type: String,
        enum: ["everyone", "followers", "nobody"],
        default: "everyone",
      },
      whoCanAddToGroups: {
        type: String,
        enum: ["everyone", "followers", "nobody"],
        default: "everyone",
      },
      storyReplies: {
        type: String,
        enum: ["everyone", "followers", "nobody"],
        default: "everyone",
      },
      allowStorySharing: { type: Boolean, default: true },
      allowStoryMentions: {
        type: String,
        enum: ["everyone", "followers", "nobody"],
        default: "everyone",
      },
      whoCanComment: {
        type: String,
        enum: ["everyone", "followers", "nobody"],
        default: "everyone",
      },
      whoCanMention: {
        type: String,
        enum: ["everyone", "followers", "nobody"],
        default: "everyone",
      },
      whoCanTag: {
        type: String,
        enum: ["everyone", "followers", "nobody"],
        default: "everyone",
      },
      manuallyApproveTags: { type: Boolean, default: false },
      hideLikeCounts: { type: Boolean, default: false },
      allowPostSharing: { type: Boolean, default: true },
      twoFactorEnabled: { type: Boolean, default: false },
    },

    closeFriends: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    restrictedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    hiddenWords: [{ type: String, trim: true, maxlength: 40 }],

    blockedUsers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
  },
  {
    timestamps: true,
  },
);

const User = mongoose.model("User", userSchema);

export default User;
