import mongoose from "mongoose";
import Post from "../models/Post.js";
import cloudinary from "../config/cloudinary.js";
import User from "../models/User.js";
import Notification from "../models/Notification.js";
import createNotification from "../utils/createNotification.js";

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 50;

const getPagination = (query) => {
  const requestedPage = Number.parseInt(query.page, 10);
  const requestedLimit = Number.parseInt(query.limit, 10);

  const page =
    Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;

  const limit =
    Number.isInteger(requestedLimit) && requestedLimit > 0
      ? Math.min(requestedLimit, MAX_LIMIT)
      : DEFAULT_LIMIT;

  return {
    page,
    limit,
    skip: (page - 1) * limit,
  };
};

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const uploadToCloudinary = (file) => {
  return new Promise((resolve, reject) => {
    const resourceType = file.mimetype.startsWith("video/") ? "video" : "image";

    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "baatein/posts",
        resource_type: resourceType,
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

// CREATE POST
export const createPost = async (req, res) => {
  let uploadedMedia;

  try {
    const caption =
      typeof req.body.caption === "string" ? req.body.caption.trim() : "";

    if (caption.length > 2200) {
      return res.status(400).json({
        message: "Caption cannot exceed 2200 characters",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        message: "Please select an image or video",
      });
    }

    const isImage = req.file.mimetype.startsWith("image/");
    const isVideo = req.file.mimetype.startsWith("video/");

    if (!isImage && !isVideo) {
      return res.status(400).json({
        message: "Only images and videos are supported",
      });
    }

    uploadedMedia = await uploadToCloudinary(req.file);

    const post = await Post.create({
      user: req.user._id,
      caption,
      mediaUrl: uploadedMedia.secure_url,
      mediaType: isVideo ? "video" : "image",
      publicId: uploadedMedia.public_id,
    });

    await post.populate("user", "username profilePicture");

    return res.status(201).json({
      message: "Post created successfully",
      post,
    });
  } catch (error) {
    console.error("Create post error:", error);

    // Remove uploaded media if saving the post failed.
    if (uploadedMedia?.public_id) {
      try {
        await cloudinary.uploader.destroy(uploadedMedia.public_id, {
          resource_type: uploadedMedia.resource_type || "image",
        });
      } catch (cleanupError) {
        console.error("Cloudinary cleanup error:", cleanupError);
      }
    }

    return res.status(500).json({
      message: "Unable to create post",
    });
  }
};


// GET HOME FEED
export const getFeed = async (req, res) => {
  try {
    const { page, limit, skip } = getPagination(req.query);

    const user = await User.findById(req.user._id)
      .select("following")
      .lean();

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    // Get users followed by the current user.
    const followingIds = user.following || [];

    // Find private accounts that the current user does not follow.
    const hiddenOwnerIds = await User.distinct("_id", {
      "privacySettings.privateAccount": true,
      followers: { $ne: req.user._id },
      _id: { $ne: req.user._id },
    });

    // Include:
    // 1. Your own posts.
    // 2. Posts from people you follow.
    // 3. Posts from other public accounts.
    // Exclude private accounts you do not follow.
    const posts = await Post.find({
      user: {
        $nin: hiddenOwnerIds,
      },
    })
      .populate("user", "username profilePicture")
      .populate("comments.user", "username profilePicture")
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    return res.status(200).json({
      posts,
      pagination: {
        page,
        limit,
        hasMore: posts.length === limit,
      },
    });
  } catch (error) {
    console.error("Feed error:", error);

    return res.status(500).json({
      message: "Unable to load feed",
    });
  }
};

// GET DISCOVER POSTS
export const getDiscoverPosts = async (req, res) => {
  try {
    const { page, limit, skip } = getPagination(req.query);

    // Find private accounts that the current user does not follow.
    // This avoids loading every private user's followers array.
    const hiddenOwnerIds = await User.distinct("_id", {
      "privacySettings.privateAccount": true,
      followers: { $ne: req.user._id },
      _id: { $ne: req.user._id },
    });

    const posts = await Post.find({
      user: {
        $nin: hiddenOwnerIds,
      },
    })
      .populate("user", "username profilePicture")
      .populate("comments.user", "username profilePicture")
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    return res.status(200).json({
      posts,
      pagination: {
        page,
        limit,
        hasMore: posts.length === limit,
      },
    });
  } catch (error) {
    console.error("Discover posts error:", error);

    return res.status(500).json({
      message: "Unable to load discover posts",
    });
  }
};

// GET POSTS BY USER
export const getUserPosts = async (req, res) => {
  try {
    const { userId } = req.params;

    if (!isValidId(userId)) {
      return res.status(400).json({
        message: "Invalid user ID",
      });
    }

    const { page, limit, skip } = getPagination(req.query);

    const owner = await User.findById(userId)
      .select("followers privacySettings")
      .lean();

    if (!owner) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const isOwner = owner._id.toString() === req.user._id.toString();

    const isFollower = (owner.followers || []).some(
      (id) => id.toString() === req.user._id.toString(),
    );

    if (owner.privacySettings?.privateAccount && !isOwner && !isFollower) {
      return res.status(403).json({
        message: "This account is private.",
      });
    }

    const posts = await Post.find({
      user: userId,
    })
      .populate("user", "username profilePicture")
      .populate("comments.user", "username profilePicture")
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    return res.status(200).json({
      posts,
      pagination: {
        page,
        limit,
        hasMore: posts.length === limit,
      },
    });
  } catch (error) {
    console.error("Get user posts error:", error);

    return res.status(500).json({
      message: "Unable to load user posts",
    });
  }
};

// LIKE OR UNLIKE POST
export const toggleLike = async (req, res) => {
  try {
    const { postId } = req.params;
    const userId = req.user._id;

    if (!isValidId(postId)) {
      return res.status(400).json({
        message: "Invalid post ID",
      });
    }

    // Try removing an existing like first.
    let post = await Post.findOneAndUpdate(
      {
        _id: postId,
        likes: userId,
      },
      {
        $pull: {
          likes: userId,
        },
      },
      {
        new: true,
      },
    ).select("user likes");

    let alreadyLiked = Boolean(post);

    // If no existing like was found, add one.
    if (!post) {
      post = await Post.findByIdAndUpdate(
        postId,
        {
          $addToSet: {
            likes: userId,
          },
        },
        {
          new: true,
        },
      ).select("user likes");
    }

    if (!post) {
      return res.status(404).json({
        message: "Post not found",
      });
    }

    if (alreadyLiked) {
      try {
        await Notification.deleteMany({
          recipient: post.user,
          sender: userId,
          post: post._id,
          type: "like",
        });

        const unreadCount = await Notification.countDocuments({
          recipient: post.user,
          isRead: false,
        });

        const io = req.app.get("io");

        if (io) {
          io.to(post.user.toString()).emit("notificationCountUpdated", {
            unreadCount,
          });
        }
      } catch (notificationError) {
        console.error("Unlike notification cleanup error:", notificationError);
      }
    } else {
      try {
        await createNotification({
          recipient: post.user,
          sender: userId,
          type: "like",
          post: post._id,
          message: "liked your post",
          io: req.app.get("io"),
        });
      } catch (notificationError) {
        console.error("Like notification error:", notificationError);
      }
    }

    return res.status(200).json({
      message: alreadyLiked ? "Post unliked" : "Post liked",
      likes: post.likes,
      liked: !alreadyLiked,
    });
  } catch (error) {
    console.error("Toggle like error:", error);

    return res.status(500).json({
      message: "Unable to update like",
    });
  }
};

// ADD COMMENT OR REPLY
export const addComment = async (req, res) => {
  try {
    const { postId } = req.params;
    const { text, parentComment } = req.body;

    if (!isValidId(postId)) {
      return res.status(400).json({
        message: "Invalid post ID",
      });
    }

    if (typeof text !== "string" || !text.trim()) {
      return res.status(400).json({
        message: "Comment cannot be empty",
      });
    }

    const commentText = text.trim();

    if (commentText.length > 1000) {
      return res.status(400).json({
        message: "Comment cannot exceed 1000 characters",
      });
    }

    if (parentComment && !isValidId(parentComment)) {
      return res.status(400).json({
        message: "Invalid parent comment ID",
      });
    }

    const post = await Post.findById(postId).select("user comments");

    if (!post) {
      return res.status(404).json({
        message: "Post not found",
      });
    }

    const postOwner = await User.findById(post.user)
      .select("followers privacySettings hiddenWords")
      .lean();

    if (!postOwner) {
      return res.status(404).json({
        message: "Post owner not found.",
      });
    }

    const isOwner = postOwner._id.toString() === req.user._id.toString();

    const isFollower = (postOwner.followers || []).some(
      (id) => id.toString() === req.user._id.toString(),
    );

    const commentRule = postOwner.privacySettings?.whoCanComment || "everyone";

    if (
      !isOwner &&
      (commentRule === "nobody" || (commentRule === "followers" && !isFollower))
    ) {
      return res.status(403).json({
        message: "This user is not accepting comments from your account.",
      });
    }

    const lowerComment = commentText.toLowerCase();

    const containsHiddenWord = (postOwner.hiddenWords || []).some(
      (word) => word && lowerComment.includes(word.toLowerCase()),
    );

    if (containsHiddenWord) {
      return res.status(400).json({
        message: "Your comment contains a word that is filtered by this user.",
      });
    }

    let parent = null;

    if (parentComment) {
      parent = post.comments.id(parentComment);

      if (!parent) {
        return res.status(404).json({
          message: "Parent comment not found",
        });
      }
    }

    const recipient = parent ? parent.user : post.user;

    post.comments.push({
      user: req.user._id,
      text: commentText,
      parentComment: parent ? parent._id : null,
    });

    await post.save();

    if (recipient.toString() !== req.user._id.toString()) {
      try {
        await createNotification({
          recipient,
          sender: req.user._id,
          type: "comment",
          post: post._id,
          message: parent
            ? "replied to your comment"
            : "commented on your post",
          io: req.app.get("io"),
        });
      } catch (notificationError) {
        console.error("Comment notification error:", notificationError);
      }
    }

    await post.populate("comments.user", "username profilePicture");

    return res.status(201).json({
      message: parent ? "Reply added" : "Comment added",
      comments: post.comments,
    });
  } catch (error) {
    console.error("Add comment error:", error);

    return res.status(500).json({
      message: "Unable to add comment",
    });
  }
};

// DELETE POST
export const deletePost = async (req, res) => {
  try {
    const { postId } = req.params;

    if (!isValidId(postId)) {
      return res.status(400).json({
        message: "Invalid post ID",
      });
    }

    const post = await Post.findById(postId).select("user publicId mediaType");

    if (!post) {
      return res.status(404).json({
        message: "Post not found",
      });
    }

    if (post.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        message: "You cannot delete this post",
      });
    }

    // Delete the database record even if Cloudinary cleanup fails.
    try {
      await cloudinary.uploader.destroy(post.publicId, {
        resource_type: post.mediaType === "video" ? "video" : "image",
      });
    } catch (cloudinaryError) {
      console.error("Cloudinary delete error:", cloudinaryError);
    }

    await post.deleteOne();

    return res.status(200).json({
      message: "Post deleted successfully",
    });
  } catch (error) {
    console.error("Delete post error:", error);

    return res.status(500).json({
      message: "Unable to delete post",
    });
  }
};
