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
    // Prevent users from receiving notifications about their own actions.
    if (recipient.toString() === sender.toString()) {
      return null;
    }

    // Create notification in MongoDB.
    const notification = await Notification.create({
      recipient,
      sender,
      type,
      post,
      message,
    });

    // Populate sender information.
    await notification.populate("sender", "username profilePicture");

    const username = notification.sender?.username || "Someone";

    // Preserve existing real-time in-app notification.
    if (io) {
      io.to(recipient.toString()).emit("newNotification", notification);
    }

    // Retrieve recipient's registered push tokens.
    const recipientUser = await User.findById(recipient).select("pushTokens");

    const tokens = (recipientUser?.pushTokens || [])
      .map((item) => item.token)
      .filter(Boolean);

    if (tokens.length > 0) {
      const notificationTitles = {
        like: "New like",
        comment: "New comment",
        follow: "New follower",
        follow_request: "Follow request",
      };

      // Include the actor's username in the notification body.
      const notificationBodies = {
        like: `${username} liked your post.`,
        comment: `${username} commented on your post.`,
        follow: `${username} started following you.`,
        follow_request: `${username} requested to follow you.`,
      };

      const pushTitle = notificationTitles[type] || "New notification";

      const pushBody =
        notificationBodies[type] || `${username} interacted with you.`;

      await sendPushNotification({
        tokens,
        title: pushTitle,
        body: pushBody,
        data: {
          notificationId: notification._id.toString(),
          type,
          senderId: notification.sender?._id?.toString() || "",
          senderUsername: username,
          postId: post?.toString() || "",
        },
      });

      console.log(`Push notification processed: ${pushTitle} - ${pushBody}`);
    } else {
      console.log(`No registered push tokens for recipient: ${recipient}`);
    }

    return notification;
  } catch (error) {
    console.error("Create notification error:", error);
    throw error;
  }
};

export default createNotification;
