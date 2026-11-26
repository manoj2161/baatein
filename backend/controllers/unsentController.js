import mongoose from "mongoose";
import Unsent from "../models/Unsent.js";
import UnsentReply from "../models/UnsentReply.js";
import User from "../models/User.js";

// CHECK WHETHER EITHER USER HAS BLOCKED THE OTHER
const isBlockedBetweenUsers = async (userId1, userId2) => {
  if (!userId1 || !userId2) return true;

  const [firstBlocksSecond, secondBlocksFirst] = await Promise.all([
    User.exists({
      _id: userId1,
      blockedUsers: userId2,
    }),
    User.exists({
      _id: userId2,
      blockedUsers: userId1,
    }),
  ]);

  return Boolean(firstBlocksSecond || secondBlocksFirst);
};

// CHECK ACCESS TO AN UNSENT MESSAGE
const canAccessUnsent = async (unsent, currentUserId) => {
  const authorId = unsent.author?._id || unsent.author;

  if (authorId.toString() === currentUserId.toString()) {
    return { allowed: true };
  }

  if (await isBlockedBetweenUsers(currentUserId, authorId)) {
    return { allowed: false, reason: "blocked" };
  }

  if (unsent.visibility === "followers") {
    const isFollower = await User.exists({
      _id: authorId,
      followers: currentUserId,
    });

    if (!isFollower) {
      return { allowed: false, reason: "followers" };
    }
  }

  return { allowed: true };
};

// FORMAT UNSENT RESPONSE
const formatUnsent = (unsent, currentUserId) => {
  const isAnonymous = unsent.visibility === "anonymous";
  const author = unsent.author;
  const reactions = unsent.reactions || [];

  const isReacted = reactions.some((reaction) => {
    const reactionUserId = reaction.user?._id || reaction.user;

    return reactionUserId?.toString() === currentUserId.toString();
  });

  const formattedAuthor =
    !isAnonymous && author && typeof author === "object"
      ? {
          _id: author._id,
          username: author.username || "",
          fullName: author.fullName || "",
          profilePicture: author.profilePicture || "",
        }
      : {
          username: "Anonymous",
          fullName: "Anonymous",
          profilePicture: "",
        };

  return {
    _id: unsent._id,
    content: unsent.content,
    category: unsent.category,
    visibility: unsent.visibility,
    author: formattedAuthor,
    reactionCount: reactions.length,
    replyCount: unsent.replyCount || 0,
    isReacted,
    isAnonymous,
    createdAt: unsent.createdAt,
    updatedAt: unsent.updatedAt,
  };
};

// FORMAT ANONYMOUS REPLY
const formatUnsentReply = (reply, currentUserId) => ({
  _id: reply._id,
  content: reply.content,
  author: {
    username: "Anonymous",
    fullName: "Anonymous",
    profilePicture: "",
  },
  isAnonymous: true,
  isOwnReply: reply.author?.toString() === currentUserId.toString(),
  createdAt: reply.createdAt,
  updatedAt: reply.updatedAt,
});

// CREATE UNSENT MESSAGE
export const createUnsent = async (req, res) => {
  try {
    const { content, category, visibility = "anonymous" } = req.body;

    const allowedCategories = [
      "To Someone",
      "To My Past",
      "To My Future",
      "An Apology",
      "A Thank You",
      "A Goodbye",
      "A Dream",
      "A Secret",
    ];

    if (typeof content !== "string" || !content.trim()) {
      return res.status(400).json({
        message: "Please write something first.",
      });
    }

    const trimmedContent = content.trim();

    if (trimmedContent.length > 5000) {
      return res.status(400).json({
        message: "Message cannot exceed 5000 characters.",
      });
    }

    if (!allowedCategories.includes(category)) {
      return res.status(400).json({
        message: "Invalid message category.",
      });
    }

    if (!["anonymous", "followers", "public"].includes(visibility)) {
      return res.status(400).json({
        message: "Invalid visibility option.",
      });
    }

    const unsent = await Unsent.create({
      author: req.user._id,
      content: trimmedContent,
      category,
      visibility,
    });

    await unsent.populate("author", "username fullName profilePicture");

    return res.status(201).json({
      message: "Your Unsent message was published.",
      unsent: formatUnsent(unsent, req.user._id),
    });
  } catch (error) {
    console.error("Create Unsent error:", error);

    return res.status(500).json({
      message: "Unable to publish your message.",
    });
  }
};

// GET UNSENT FEED
export const getUnsentFeed = async (req, res) => {
  try {
    const currentUserId = req.user._id;

    const currentUser = await User.findById(currentUserId)
      .select("following blockedUsers")
      .lean();

    if (!currentUser) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    const blockedByUsers = await User.distinct("_id", {
      blockedUsers: currentUserId,
    });

    const excludedIds = [
      ...(currentUser.blockedUsers || []),
      ...blockedByUsers,
    ];

    const unsentMessages = await Unsent.find({
      author: { $nin: excludedIds },
      $or: [
        { visibility: "anonymous" },
        { visibility: "public" },
        {
          visibility: "followers",
          author: { $in: currentUser.following || [] },
        },
      ],
    })
      .select(
        "author content category visibility reactions replyCount createdAt updatedAt",
      )
      .populate("author", "username fullName profilePicture")
      .sort({ createdAt: -1, _id: -1 })
      .limit(50)
      .lean();

    const formattedMessages = unsentMessages.map((unsent) =>
      formatUnsent(unsent, currentUserId),
    );

    return res.status(200).json({
      unsent: formattedMessages,
      count: formattedMessages.length,
    });
  } catch (error) {
    console.error("Get Unsent feed error:", error);

    return res.status(500).json({
      message: "Unable to load Unsent messages.",
    });
  }
};

// GET MY UNSENT MESSAGES
export const getMyUnsent = async (req, res) => {
  try {
    const unsentMessages = await Unsent.find({
      author: req.user._id,
    })
      .select(
        "author content category visibility reactions replyCount createdAt updatedAt",
      )
      .populate("author", "username fullName profilePicture")
      .sort({ createdAt: -1, _id: -1 })
      .lean();

    return res.status(200).json({
      unsent: unsentMessages.map((unsent) =>
        formatUnsent(unsent, req.user._id),
      ),
    });
  } catch (error) {
    console.error("Get my Unsent error:", error);

    return res.status(500).json({
      message: "Unable to load your messages.",
    });
  }
};

// TOGGLE REACTION
export const toggleUnsentReaction = async (req, res) => {
  try {
    const { unsentId } = req.params;
    const currentUserId = req.user._id;

    if (!mongoose.isValidObjectId(unsentId)) {
      return res.status(400).json({
        message: "Invalid message ID.",
      });
    }

    const unsent = await Unsent.findById(unsentId)
      .select("author visibility")
      .lean();

    if (!unsent) {
      return res.status(404).json({
        message: "Message not found.",
      });
    }

    const access = await canAccessUnsent(unsent, currentUserId);

    if (!access.allowed) {
      return res.status(access.reason === "blocked" ? 404 : 403).json({
        message:
          access.reason === "blocked"
            ? "Message not found."
            : "You cannot interact with this message.",
      });
    }

    // Atomically remove an existing reaction.
    const removed = await Unsent.updateOne(
      {
        _id: unsentId,
        "reactions.user": currentUserId,
      },
      {
        $pull: {
          reactions: { user: currentUserId },
        },
      },
    );

    let isReacted;

    if (removed.modifiedCount > 0) {
      isReacted = false;
    } else {
      // Add the reaction only if it does not already exist.
      await Unsent.updateOne(
        {
          _id: unsentId,
          "reactions.user": { $ne: currentUserId },
        },
        {
          $push: {
            reactions: {
              user: currentUserId,
              type: "felt",
            },
          },
        },
      );

      isReacted = true;
    }

    const updatedUnsent = await Unsent.findById(unsentId)
      .select("reactions")
      .lean();

    if (!updatedUnsent) {
      return res.status(404).json({
        message: "Message not found.",
      });
    }

    const actuallyReacted = updatedUnsent.reactions.some(
      (reaction) => reaction.user.toString() === currentUserId.toString(),
    );

    return res.status(200).json({
      message: actuallyReacted ? "You felt this too." : "Reaction removed.",
      isReacted: actuallyReacted,
      reactionCount: updatedUnsent.reactions.length,
    });
  } catch (error) {
    console.error("Toggle Unsent reaction error:", error);

    return res.status(500).json({
      message: "Unable to update reaction.",
    });
  }
};

// CREATE ANONYMOUS REPLY
export const createUnsentReply = async (req, res) => {
  try {
    const { unsentId } = req.params;
    const { content } = req.body;
    const currentUserId = req.user._id;

    if (!mongoose.isValidObjectId(unsentId)) {
      return res.status(400).json({
        message: "Invalid message ID.",
      });
    }

    if (typeof content !== "string" || !content.trim()) {
      return res.status(400).json({
        message: "Please write a reply first.",
      });
    }

    const trimmedContent = content.trim();

    if (trimmedContent.length > 1000) {
      return res.status(400).json({
        message: "Reply cannot exceed 1000 characters.",
      });
    }

    const unsent = await Unsent.findById(unsentId)
      .select("author visibility replyCount")
      .lean();

    if (!unsent) {
      return res.status(404).json({
        message: "Message not found.",
      });
    }

    const access = await canAccessUnsent(unsent, currentUserId);

    if (!access.allowed) {
      return res.status(access.reason === "blocked" ? 404 : 403).json({
        message:
          access.reason === "blocked"
            ? "Message not found."
            : "You cannot reply to this message.",
      });
    }

    const reply = await UnsentReply.create({
      unsent: unsentId,
      author: currentUserId,
      content: trimmedContent,
      isAnonymous: true,
    });

    const updatedUnsent = await Unsent.findByIdAndUpdate(
      unsentId,
      { $inc: { replyCount: 1 } },
      { new: true },
    ).select("replyCount");

    return res.status(201).json({
      message: "Your anonymous reply was published.",
      reply: formatUnsentReply(reply, currentUserId),
      replyCount: updatedUnsent?.replyCount ?? (unsent.replyCount || 0) + 1,
    });
  } catch (error) {
    console.error("Create Unsent reply error:", error);

    return res.status(500).json({
      message: "Unable to publish your reply.",
    });
  }
};

// GET REPLIES
export const getUnsentReplies = async (req, res) => {
  try {
    const { unsentId } = req.params;
    const currentUserId = req.user._id;

    if (!mongoose.isValidObjectId(unsentId)) {
      return res.status(400).json({
        message: "Invalid message ID.",
      });
    }

    const unsent = await Unsent.findById(unsentId)
      .select("author visibility")
      .lean();

    if (!unsent) {
      return res.status(404).json({
        message: "Message not found.",
      });
    }

    const access = await canAccessUnsent(unsent, currentUserId);

    if (!access.allowed) {
      return res.status(access.reason === "blocked" ? 404 : 403).json({
        message:
          access.reason === "blocked"
            ? "Message not found."
            : "You cannot view replies to this message.",
      });
    }

    const replies = await UnsentReply.find({
      unsent: unsentId,
    })
      .select("unsent author content isAnonymous createdAt updatedAt")
      .sort({ createdAt: 1, _id: 1 })
      .lean();

    return res.status(200).json({
      replies: replies.map((reply) => formatUnsentReply(reply, currentUserId)),
      count: replies.length,
    });
  } catch (error) {
    console.error("Get Unsent replies error:", error);

    return res.status(500).json({
      message: "Unable to load replies.",
    });
  }
};

// DELETE OWN REPLY
export const deleteUnsentReply = async (req, res) => {
  try {
    const { unsentId, replyId } = req.params;
    const currentUserId = req.user._id;

    if (
      !mongoose.isValidObjectId(unsentId) ||
      !mongoose.isValidObjectId(replyId)
    ) {
      return res.status(400).json({
        message: "Invalid message or reply ID.",
      });
    }

    const reply = await UnsentReply.findOneAndDelete({
      _id: replyId,
      unsent: unsentId,
      author: currentUserId,
    });

    if (!reply) {
      return res.status(404).json({
        message: "Reply not found or you are not allowed to delete it.",
      });
    }

    await Unsent.updateOne(
      {
        _id: unsentId,
        replyCount: { $gt: 0 },
      },
      {
        $inc: { replyCount: -1 },
      },
    );

    return res.status(200).json({
      message: "Your reply was deleted.",
    });
  } catch (error) {
    console.error("Delete Unsent reply error:", error);

    return res.status(500).json({
      message: "Unable to delete reply.",
    });
  }
};

// DELETE UNSENT MESSAGE
export const deleteUnsent = async (req, res) => {
  try {
    const { unsentId } = req.params;

    if (!mongoose.isValidObjectId(unsentId)) {
      return res.status(400).json({
        message: "Invalid message ID.",
      });
    }

    const unsent = await Unsent.findOneAndDelete({
      _id: unsentId,
      author: req.user._id,
    });

    if (!unsent) {
      return res.status(404).json({
        message: "Message not found or you are not allowed to delete it.",
      });
    }

    await UnsentReply.deleteMany({
      unsent: unsentId,
    });

    return res.status(200).json({
      message: "Unsent message deleted successfully.",
    });
  } catch (error) {
    console.error("Delete Unsent error:", error);

    return res.status(500).json({
      message: "Unable to delete message.",
    });
  }
};
