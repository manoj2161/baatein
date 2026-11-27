import mongoose from "mongoose";

const otpVerificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },

    purpose: {
      type: String,
      enum: ["signup", "password-reset"],
      required: true,
    },

    otpHash: {
      type: String,
      required: true,
    },

    expiresAt: {
      type: Date,
      required: true,
    },

    attempts: {
      type: Number,
      default: 0,
    },

    resendCount: {
      type: Number,
      default: 0,
    },

    resendWindowStartedAt: {
      type: Date,
      default: Date.now,
    },

    lastSentAt: {
      type: Date,
      default: Date.now,
    },

    verifiedAt: {
      type: Date,
      default: null,
    },

    resetGrantHash: {
      type: String,
      default: null,
    },

    resetGrantExpiresAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

// Automatically remove expired OTP records.
otpVerificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// One active challenge per user and purpose.
otpVerificationSchema.index({ userId: 1, purpose: 1 }, { unique: true });

const OtpVerification = mongoose.model(
  "OtpVerification",
  otpVerificationSchema,
);

export default OtpVerification;
