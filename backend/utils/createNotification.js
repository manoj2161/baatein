import Notification from "../models/Notification.js";
import User from "../models/User.js";
import sendPushNotification from "./sendPushNotification.js";

const createNotification = async ({
  recipient,
  sender,
  type,
  post = null,
  message = "",
  io = null,
}) => {
  try {
    if (recipient.toString() === sender.toString()) {
      return null;
    }

    const notification = await Notification.create({
      recipient,
      sender,
      type,
      post,
      message,
    });

    await notification.populate("sender", "username profilePicture");

    // Existing real-time in-app notification.
    if (io) {
      io.to(recipient.toString()).emit("newNotification", notification);
    }

    // Load recipient's registered push devices.
    const recipientUser = await User.findById(recipient).select("pushTokens");

    const tokens = (recipientUser?.pushTokens || []).map((item) => item.token);

    if (tokens.length > 0) {
      const username = notification.sender?.username || "Someone";

      const notificationTitles = {
        like: "New like",
        comment: "New comment",
        follow: "New follower",
        follow_request: "Follow request",
      };

      const notificationBodies = {
        like: `${username} liked your post.`,
        comment: `${username} commented on your post.`,
        follow: `${username} started following you.`,
        follow_request: `${username} requested to follow you.`,
      };

      await sendPushNotification({
        tokens,
        title: notificationTitles[type] || "New notification",
        body:
          message ||
          notificationBodies[type] ||
          `${username} interacted with you.`,
        data: {
          notificationId: notification._id.toString(),
          type,
          senderId: notification.sender?._id?.toString() || "",
          postId: post?.toString() || "",
        },
      });
    }

    return notification;
  } catch (error) {
    console.error("Create notification error:", error);
    throw error;
  }
};

export default createNotification;
