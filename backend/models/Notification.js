import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    type: {
      type: String,
      enum: ["like", "comment", "follow", "follow_request"],
      required: true,
    },

    post: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Post",
      default: null,
    },

    message: {
      type: String,
      default: "",
    },

    isRead: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true },
);

// Fetch a user's notifications, newest first.
notificationSchema.index({
  recipient: 1,
  createdAt: -1,
});

// Fetch unread notifications for a user.
notificationSchema.index({
  recipient: 1,
  isRead: 1,
  createdAt: -1,
});

// Find and delete a specific like notification.
notificationSchema.index({
  recipient: 1,
  sender: 1,
  post: 1,
  type: 1,
});

const Notification = mongoose.model("Notification", notificationSchema);

export default Notification;
