import mongoose from "mongoose";

import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import User from "../models/User.js";
import cloudinary from "../config/cloudinary.js";
import sendPushNotification from "../utils/sendPushNotification.js";

// UPLOAD MESSAGE MEDIA TO CLOUDINARY
const uploadMessageMedia = (file) => {
  return new Promise((resolve, reject) => {
    const resourceType = file.mimetype.startsWith("video/") ? "video" : "image";

    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "baatein/messages",
        resource_type: resourceType,
      },
      (error, result) => {
        if (error) reject(error);
        else resolve(result);
      },
    );

    stream.end(file.buffer);
  });
};

// CHECK WHETHER EITHER USER HAS BLOCKED THE OTHER
const isBlockedBetweenUsers = async (userId1, userId2) => {
  if (!userId1 || !userId2) return true;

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

// GET OTHER PARTICIPANT FROM CONVERSATION
const getOtherParticipantId = (conversation, currentUserId) => {
  return conversation.participants.find(
    (id) => id.toString() !== currentUserId.toString(),
  );
};

// GET ACTIVE OR ARCHIVED CONVERSATIONS
const getConversationList = async (userId, archived = false) => {
  const conversationFilter = {
    participants: userId,
    archivedBy: archived ? userId : { $ne: userId },
    deletedBy: { $ne: userId },
  };

  const conversations = await Conversation.find(conversationFilter)
    .populate("participants", "username profilePicture lastSeen")
    .populate("lastMessage")
    .sort({ updatedAt: -1, _id: -1 })
    .lean();

  if (conversations.length === 0) return [];

  const conversationIds = conversations.map((item) => item._id);

  const otherUserIds = [
    ...new Map(
      conversations
        .map((conversation) => {
          const otherId = getOtherParticipantId(conversation, userId);
          return otherId ? [otherId.toString(), otherId] : null;
        })
        .filter(Boolean),
    ).values(),
  ];

  const [currentUser, usersWhoBlockedCurrentUser] = await Promise.all([
    User.findById(userId).select("blockedUsers").lean(),
    User.find({
      _id: { $in: otherUserIds },
      blockedUsers: userId,
    })
      .select("_id")
      .lean(),
  ]);

  const blockedIds = new Set(
    (currentUser?.blockedUsers || []).map((id) => id.toString()),
  );

  usersWhoBlockedCurrentUser.forEach((user) => {
    blockedIds.add(user._id.toString());
  });

  const unreadResults = await Message.aggregate([
    {
      $match: {
        conversation: { $in: conversationIds },
        sender: { $ne: userId },
        isRead: false,
        deletedFor: { $ne: userId },
      },
    },
    {
      $group: {
        _id: "$conversation",
        unreadCount: { $sum: 1 },
      },
    },
  ]);

  const unreadCounts = new Map(
    unreadResults.map((item) => [item._id.toString(), item.unreadCount]),
  );

  const hiddenLastMessageConversationIds = conversations
    .filter((conversation) => {
      const otherId = getOtherParticipantId(conversation, userId);
      const isBlocked = otherId && blockedIds.has(otherId.toString());

      return (
        !isBlocked &&
        conversation.lastMessage &&
        conversation.lastMessage.deletedFor?.some(
          (id) => id.toString() === userId.toString(),
        )
      );
    })
    .map((conversation) => conversation._id);

  const visibleLastMessages =
    hiddenLastMessageConversationIds.length > 0
      ? await Message.aggregate([
          {
            $match: {
              conversation: {
                $in: hiddenLastMessageConversationIds,
              },
              deletedFor: { $ne: userId },
            },
          },
          {
            $sort: {
              createdAt: -1,
              _id: -1,
            },
          },
          {
            $group: {
              _id: "$conversation",
              message: { $first: "$$ROOT" },
            },
          },
        ])
      : [];

  const visibleMessageMap = new Map(
    visibleLastMessages.map((item) => [item._id.toString(), item.message]),
  );

  return conversations.map((conversation) => {
    const otherId = getOtherParticipantId(conversation, userId);
    const isBlocked = otherId ? blockedIds.has(otherId.toString()) : false;

    const conversationData = { ...conversation };

    if (isBlocked) {
      conversationData.lastMessage = null;
    } else if (
      conversationData.lastMessage?.deletedFor?.some(
        (id) => id.toString() === userId.toString(),
      )
    ) {
      conversationData.lastMessage =
        visibleMessageMap.get(conversation._id.toString()) || null;
    }

    return {
      ...conversationData,
      unreadCount: isBlocked
        ? 0
        : unreadCounts.get(conversation._id.toString()) || 0,
      isBlocked,
    };
  });
};

// CREATE OR GET CONVERSATION
export const createConversation = async (req, res) => {
  try {
    const { userId } = req.body || {};
    const currentUserId = req.user._id;

    if (
      !userId ||
      !mongoose.Types.ObjectId.isValid(userId) ||
      userId.toString() === currentUserId.toString()
    ) {
      return res.status(400).json({ message: "Invalid user" });
    }

    const otherUser = await User.findById(userId).select(
      "followers privacySettings",
    );

    if (!otherUser) {
      return res.status(404).json({ message: "User not found" });
    }

    if (await isBlockedBetweenUsers(currentUserId, userId)) {
      return res.status(403).json({
        message: "You cannot start a conversation with this user.",
      });
    }

    const followsRecipient = (otherUser.followers || []).some(
      (id) => id.toString() === currentUserId.toString(),
    );

    const messageRule = otherUser.privacySettings?.whoCanMessage || "everyone";

    if (
      messageRule === "nobody" ||
      (messageRule === "followers" && !followsRecipient)
    ) {
      return res.status(403).json({
        message: "This user is not accepting messages from your account.",
      });
    }

    let conversation = await Conversation.findOne({
      participants: {
        $all: [currentUserId, userId],
        $size: 2,
      },
    });

    if (!conversation) {
      conversation = await Conversation.create({
        participants: [currentUserId, userId],
      });
    }

    await Conversation.updateOne(
      { _id: conversation._id },
      {
        $pull: {
          archivedBy: currentUserId,
          deletedBy: currentUserId,
        },
      },
    );

    conversation = await Conversation.findById(conversation._id).populate(
      "participants",
      "username profilePicture lastSeen",
    );

    return res.status(200).json({ conversation });
  } catch (error) {
    console.error("Create conversation error:", error);

    return res.status(500).json({
      message: "Unable to create conversation",
    });
  }
};

// GET ACTIVE INBOX CONVERSATIONS
export const getConversations = async (req, res) => {
  try {
    const conversations = await getConversationList(req.user._id, false);
    return res.status(200).json({ conversations });
  } catch (error) {
    console.error("Get conversations error:", error);

    return res.status(500).json({
      message: "Unable to load conversations",
    });
  }
};

// GET ARCHIVED CONVERSATIONS
export const getArchivedConversations = async (req, res) => {
  try {
    const conversations = await getConversationList(req.user._id, true);
    return res.status(200).json({ conversations });
  } catch (error) {
    console.error("Get archived conversations error:", error);

    return res.status(500).json({
      message: "Unable to load conversations",
    });
  }
};

// ARCHIVE CONVERSATION
export const archiveConversation = async (req, res) => {
  try {
    const conversation = await Conversation.findOneAndUpdate(
      {
        _id: req.params.conversationId,
        participants: req.user._id,
      },
      {
        $addToSet: { archivedBy: req.user._id },
      },
      { new: true },
    );

    if (!conversation) {
      return res.status(404).json({
        message: "Conversation not found",
      });
    }

    return res.status(200).json({
      message: "Conversation archived",
    });
  } catch (error) {
    console.error("Archive conversation error:", error);

    return res.status(500).json({
      message: "Unable to archive conversation",
    });
  }
};

// UNARCHIVE CONVERSATION
export const unarchiveConversation = async (req, res) => {
  try {
    const conversation = await Conversation.findOneAndUpdate(
      {
        _id: req.params.conversationId,
        participants: req.user._id,
      },
      {
        $pull: {
          archivedBy: req.user._id,
          deletedBy: req.user._id,
        },
      },
      { new: true },
    );

    if (!conversation) {
      return res.status(404).json({
        message: "Conversation not found",
      });
    }

    return res.status(200).json({
      message: "Conversation restored",
    });
  } catch (error) {
    console.error("Unarchive conversation error:", error);

    return res.status(500).json({
      message: "Unable to restore conversation",
    });
  }
};

// DELETE CONVERSATION FOR CURRENT USER ONLY
export const deleteConversation = async (req, res) => {
  try {
    const conversation = await Conversation.findOneAndUpdate(
      {
        _id: req.params.conversationId,
        participants: req.user._id,
      },
      {
        $addToSet: { deletedBy: req.user._id },
        $pull: { archivedBy: req.user._id },
      },
      { new: true },
    );

    if (!conversation) {
      return res.status(404).json({
        message: "Conversation not found",
      });
    }

    return res.status(200).json({
      message: "Conversation deleted from your inbox",
    });
  } catch (error) {
    console.error("Delete conversation error:", error);

    return res.status(500).json({
      message: "Unable to delete conversation",
    });
  }
};

// GET CONVERSATION MESSAGES
export const getMessages = async (req, res) => {
  try {
    const userId = req.user._id;
    const { conversationId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({ message: "Invalid conversation ID" });
    }

    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: userId,
    })
      .select("participants")
      .lean();

    if (!conversation) {
      return res.status(404).json({
        message: "Conversation not found",
      });
    }

    const otherUserId = getOtherParticipantId(conversation, userId);

    if (await isBlockedBetweenUsers(userId, otherUserId)) {
      return res.status(403).json({
        message: "You cannot access this conversation.",
      });
    }

    const messages = await Message.find({
      conversation: conversation._id,
      deletedFor: { $ne: userId },
    })
      .select(
        "conversation sender text mediaUrl mediaType isRead readAt isDeletedForEveryone deletedAt createdAt updatedAt",
      )
      .populate("sender", "username profilePicture")
      .sort({ createdAt: -1, _id: -1 })
      .limit(200)
      .lean();

    messages.reverse();

    return res.status(200).json({ messages });
  } catch (error) {
    console.error("Get messages error:", error);

    return res.status(500).json({
      message: "Unable to load messages",
    });
  }
};

// SEND TEXT, IMAGE, OR VIDEO MESSAGE
export const sendMessage = async (req, res) => {
  let uploadedMedia;

  try {
    const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";

    const file = req.file;
    const currentUserId = req.user._id;
    const { conversationId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({ message: "Invalid conversation ID" });
    }

    if (text.length > 5000) {
      return res.status(400).json({
        message: "Message cannot exceed 5000 characters",
      });
    }

    if (!text && !file) {
      return res.status(400).json({
        message: "Please enter a message or select a photo/video.",
      });
    }

    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: currentUserId,
    });

    if (!conversation) {
      return res.status(404).json({
        message: "Conversation not found",
      });
    }

    const otherUserId = getOtherParticipantId(conversation, currentUserId);

    if (!otherUserId) {
      return res.status(400).json({
        message: "Invalid conversation participants",
      });
    }

    if (await isBlockedBetweenUsers(currentUserId, otherUserId)) {
      return res.status(403).json({
        message: "You cannot send messages to this user.",
      });
    }

    const recipient = await User.findById(otherUserId).select(
      "username followers privacySettings pushTokens",
    );

    if (!recipient) {
      return res.status(404).json({ message: "User not found" });
    }

    const followsRecipient = (recipient.followers || []).some(
      (id) => id.toString() === currentUserId.toString(),
    );

    const messageRule = recipient.privacySettings?.whoCanMessage || "everyone";

    if (
      messageRule === "nobody" ||
      (messageRule === "followers" && !followsRecipient)
    ) {
      return res.status(403).json({
        message: "This user is not accepting messages from your account.",
      });
    }

    let mediaUrl = "";
    let mediaType = "none";

    if (file) {
      uploadedMedia = await uploadMessageMedia(file);
      mediaUrl = uploadedMedia.secure_url;
      mediaType = file.mimetype.startsWith("video/") ? "video" : "image";
    }

    const newMessage = await Message.create({
      conversation: conversation._id,
      sender: currentUserId,
      text,
      mediaUrl,
      mediaType,
    });

    await Conversation.updateOne(
      { _id: conversation._id },
      {
        $set: { lastMessage: newMessage._id },
        $pull: {
          archivedBy: currentUserId,
          deletedBy: currentUserId,
        },
        $currentDate: { updatedAt: true },
      },
    );

    await newMessage.populate("sender", "username profilePicture");

    // Existing Socket.IO event.
    const io = req.app.get("io");

    if (io) {
      conversation.participants.forEach((participantId) => {
        io.to(participantId.toString()).emit("newMessage", newMessage);
      });
    }

    // Send push notification to the recipient's registered devices.
    try {
      const pushTokens = (recipient.pushTokens || [])
        .map((item) => item.token)
        .filter(Boolean);

      if (pushTokens.length > 0) {
        const senderName = newMessage.sender?.username || "Someone";

        let notificationBody = text;

        if (!notificationBody) {
          notificationBody =
            mediaType === "video" ? "Sent you a video" : "Sent you a photo";
        }

        if (notificationBody.length > 120) {
          notificationBody = `${notificationBody.substring(0, 117)}...`;
        }

        await sendPushNotification({
          tokens: pushTokens,
          title: `New message from ${senderName}`,
          body: notificationBody,
          data: {
            type: "message",
            conversationId: conversation._id.toString(),
            senderId: currentUserId.toString(),
            senderUsername: senderName,
          },
        });

        console.log(
          `Message push notification processed for ${recipient.username}`,
        );
      } else {
        console.log(`No registered push tokens for ${recipient.username}`);
      }
    } catch (pushError) {
      console.error("Message push notification error:", pushError);
    }

    return res.status(201).json({
      message: "Message sent successfully",
      newMessage,
    });
  } catch (error) {
    if (uploadedMedia?.public_id) {
      try {
        await cloudinary.uploader.destroy(uploadedMedia.public_id, {
          resource_type: uploadedMedia.resource_type || "image",
        });
      } catch (cleanupError) {
        console.error("Message media cleanup error:", cleanupError);
      }
    }

    console.error("Send message error:", error);

    return res.status(500).json({
      message: "Unable to send message",
    });
  }
};

// DELETE SELECTED MESSAGES FOR EVERYONE
export const deleteMessagesForEveryone = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { messageIds } = req.body || {};
    const userId = req.user._id;

    if (
      !mongoose.Types.ObjectId.isValid(conversationId) ||
      !Array.isArray(messageIds) ||
      messageIds.length === 0 ||
      !messageIds.every((id) => mongoose.Types.ObjectId.isValid(id))
    ) {
      return res.status(400).json({
        message: "Please select valid messages",
      });
    }

    const uniqueMessageIds = [...new Set(messageIds.map(String))];

    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: userId,
    })
      .select("participants")
      .lean();

    if (!conversation) {
      return res.status(404).json({
        message: "Conversation not found",
      });
    }

    const messages = await Message.find({
      _id: { $in: uniqueMessageIds },
      conversation: conversationId,
      sender: userId,
      isDeletedForEveryone: false,
    }).select("_id");

    if (messages.length !== uniqueMessageIds.length) {
      return res.status(400).json({
        message: "You can only delete your own messages for everyone",
      });
    }

    await Message.updateMany(
      {
        _id: { $in: uniqueMessageIds },
        conversation: conversationId,
        sender: userId,
      },
      {
        $set: {
          text: "",
          mediaUrl: "",
          mediaType: "none",
          isDeletedForEveryone: true,
          deletedAt: new Date(),
        },
      },
    );

    const deletedMessages = await Message.find({
      _id: { $in: uniqueMessageIds },
      conversation: conversationId,
    })
      .populate("sender", "username profilePicture")
      .lean();

    const io = req.app.get("io");

    if (io) {
      conversation.participants.forEach((participantId) => {
        io.to(participantId.toString()).emit("messagesDeleted", {
          conversationId: conversationId.toString(),
          messages: deletedMessages,
          messageIds: uniqueMessageIds,
        });
      });
    }

    return res.status(200).json({
      message: "Messages deleted for everyone",
      messages: deletedMessages,
      messageIds: uniqueMessageIds,
    });
  } catch (error) {
    console.error("Delete messages for everyone error:", error);

    return res.status(500).json({
      message: "Unable to delete messages",
    });
  }
};

// DELETE SELECTED MESSAGES FOR CURRENT USER
export const deleteMessagesForMe = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { messageIds } = req.body || {};
    const userId = req.user._id;

    if (
      !mongoose.Types.ObjectId.isValid(conversationId) ||
      !Array.isArray(messageIds) ||
      messageIds.length === 0 ||
      !messageIds.every((id) => mongoose.Types.ObjectId.isValid(id))
    ) {
      return res.status(400).json({
        message: "Please select valid messages",
      });
    }

    const uniqueMessageIds = [...new Set(messageIds.map(String))];

    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: userId,
    })
      .select("_id")
      .lean();

    if (!conversation) {
      return res.status(404).json({
        message: "Conversation not found",
      });
    }

    const messages = await Message.find({
      _id: { $in: uniqueMessageIds },
      conversation: conversationId,
    }).select("_id");

    if (messages.length !== uniqueMessageIds.length) {
      return res.status(400).json({
        message: "One or more messages were not found",
      });
    }

    await Message.updateMany(
      {
        _id: { $in: uniqueMessageIds },
        conversation: conversationId,
      },
      {
        $addToSet: { deletedFor: userId },
      },
    );

    return res.status(200).json({
      message: "Messages deleted from your chat",
      messageIds: uniqueMessageIds,
    });
  } catch (error) {
    console.error("Delete messages for me error:", error);

    return res.status(500).json({
      message: "Unable to delete messages",
    });
  }
};

// MARK RECEIVED MESSAGES AS READ
export const markMessagesAsRead = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const userId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({
        message: "Invalid conversation ID",
      });
    }

    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: userId,
    })
      .select("participants")
      .lean();

    if (!conversation) {
      return res.status(404).json({
        message: "Conversation not found",
      });
    }

    const otherUserId = getOtherParticipantId(conversation, userId);

    if (await isBlockedBetweenUsers(userId, otherUserId)) {
      return res.status(403).json({
        message: "You cannot access this conversation.",
      });
    }

    const reader = await User.findById(userId).select("privacySettings").lean();

    const sendReadReceipt = reader?.privacySettings?.readReceipts !== false;

    const unreadMessages = await Message.find({
      conversation: conversationId,
      sender: { $ne: userId },
      isRead: false,
      deletedFor: { $ne: userId },
    }).select("_id sender");

    if (unreadMessages.length === 0) {
      return res.status(200).json({
        message: "No unread messages",
        messageIds: [],
        unreadCount: 0,
      });
    }

    const messageObjectIds = unreadMessages.map((message) => message._id);
    const messageIds = messageObjectIds.map((id) => id.toString());

    await Message.updateMany(
      {
        _id: { $in: messageObjectIds },
        conversation: conversationId,
        sender: { $ne: userId },
      },
      {
        $set: {
          isRead: true,
          readAt: new Date(),
        },
      },
    );

    const io = req.app.get("io");

    if (io) {
      if (sendReadReceipt) {
        const senderIds = [
          ...new Set(
            unreadMessages.map((message) => message.sender.toString()),
          ),
        ];

        senderIds.forEach((senderId) => {
          io.to(senderId).emit("messagesSeen", {
            conversationId: conversationId.toString(),
            readerId: userId.toString(),
            messageIds,
          });
        });
      }

      io.to(userId.toString()).emit("unreadCountUpdated", {
        conversationId: conversationId.toString(),
        unreadCount: 0,
      });
    }

    return res.status(200).json({
      message: sendReadReceipt
        ? "Messages marked as read"
        : "Messages marked as read without sending receipts",
      messageIds,
      unreadCount: 0,
      receiptsDisabled: !sendReadReceipt,
    });
  } catch (error) {
    console.error("Mark messages as read error:", error);

    return res.status(500).json({
      message: "Unable to mark messages as read",
    });
  }
};
