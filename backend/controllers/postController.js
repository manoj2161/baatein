import Post from "../models/Post.js";
import cloudinary from "../config/cloudinary.js";
import User from "../models/User.js";
import Notification from "../models/Notification.js";
import createNotification from "../utils/createNotification.js";

// Upload media to Cloudinary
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
  try {
    const { caption } = req.body;

    if (!req.file) {
      return res.status(400).json({
        message: "Please select an image or video",
      });
    }

    const uploadedMedia = await uploadToCloudinary(req.file);

    const post = await Post.create({
      user: req.user._id,
      caption: caption || "",
      mediaUrl: uploadedMedia.secure_url,
      mediaType: req.file.mimetype.startsWith("video/") ? "video" : "image",
      publicId: uploadedMedia.public_id,
    });

    await post.populate("user", "username profilePicture");

    return res.status(201).json({
      message: "Post created successfully",
      post,
    });
  } catch (error) {
    console.error("Create post error:", error);

    return res.status(500).json({
      message: "Unable to create post",
    });
  }
};

// GET HOME FEED
export const getFeed = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select("following");

    const followingIds = user.following.map((id) => id.toString());

    const feed = await Post.find({
      user: { $in: [...followingIds, req.user._id] },
    })
      .populate("user", "username profilePicture")
      .populate("comments.user", "username profilePicture")
      .sort({ createdAt: -1 })
      .limit(50);

    return res.status(200).json({
      posts: feed,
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
    const privateOwners = await User.find({ "privacySettings.privateAccount": true }).select("_id followers");
    const hiddenOwnerIds = privateOwners
      .filter((owner) => owner._id.toString() !== req.user._id.toString() && !owner.followers.some((id) => id.toString() === req.user._id.toString()))
      .map((owner) => owner._id);
    const posts = await Post.find({ user: { $nin: hiddenOwnerIds } })
      .populate("user", "username profilePicture")
      .populate("comments.user", "username profilePicture")
      .sort({ createdAt: -1 })
      .limit(50);

    return res.status(200).json({
      posts,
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
    const owner = await User.findById(req.params.userId).select("followers privacySettings");
    if (!owner) return res.status(404).json({ message: "User not found." });
    const isOwner = owner._id.toString() === req.user._id.toString();
    const isFollower = owner.followers.some((id) => id.toString() === req.user._id.toString());
    if (owner.privacySettings?.privateAccount && !isOwner && !isFollower) {
      return res.status(403).json({ message: "This account is private." });
    }
    const posts = await Post.find({
      user: req.params.userId,
    })
      .populate("user", "username profilePicture")
      .populate("comments.user", "username profilePicture")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      posts,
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
    const post = await Post.findById(req.params.postId);

    if (!post) {
      return res.status(404).json({
        message: "Post not found",
      });
    }

    const alreadyLiked = post.likes.some(
      (id) => id.toString() === req.user._id.toString(),
    );

    if (alreadyLiked) {
      post.likes.pull(req.user._id);
      await post.save();

      try {
        await Notification.deleteMany({
          recipient: post.user,
          sender: req.user._id,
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
      post.likes.addToSet(req.user._id);
      await post.save();

      try {
        await createNotification({
          recipient: post.user,
          sender: req.user._id,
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
    const { text, parentComment } = req.body;

    if (!text || !text.trim()) {
      return res.status(400).json({
        message: "Comment cannot be empty",
      });
    }

    const post = await Post.findById(req.params.postId);

    if (!post) {
      return res.status(404).json({
        message: "Post not found",
      });
    }

    const postOwner = await User.findById(post.user).select("followers privacySettings hiddenWords");
    if (!postOwner) return res.status(404).json({ message: "Post owner not found." });
    const isOwner = postOwner._id.toString() === req.user._id.toString();
    const isFollower = (postOwner.followers || []).some((id) => id.toString() === req.user._id.toString());
    const commentRule = postOwner.privacySettings?.whoCanComment || "everyone";
    if (!isOwner && (commentRule === "nobody" || (commentRule === "followers" && !isFollower))) {
      return res.status(403).json({ message: "This user is not accepting comments from your account." });
    }
    const lowerComment = text.toLowerCase();
    if ((postOwner.hiddenWords || []).some((word) => word && lowerComment.includes(word.toLowerCase()))) {
      return res.status(400).json({ message: "Your comment contains a word that is filtered by this user." });
    }

    let parent = null;

    // Find the parent comment when replying
    if (parentComment) {
      parent = post.comments.id(parentComment);

      if (!parent) {
        return res.status(404).json({
          message: "Parent comment not found",
        });
      }
    }

    // Save comment or reply
    post.comments.push({
      user: req.user._id,
      text: text.trim(),
      parentComment: parent ? parent._id : null,
    });

    await post.save();

    // Notify the post owner or parent comment author
    try {
      const recipient = parent ? parent.user : post.user;

      if (recipient.toString() !== req.user._id.toString()) {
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
      }
    } catch (notificationError) {
      console.error("Comment notification error:", notificationError);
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
    const post = await Post.findById(req.params.postId);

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

    await cloudinary.uploader.destroy(post.publicId, {
      resource_type: post.mediaType === "video" ? "video" : "image",
    });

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
