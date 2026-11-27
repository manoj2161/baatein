import mongoose from "mongoose";
import Story from "../models/Story.js";
import User from "../models/User.js";
import cloudinary from "../config/cloudinary.js";

const STORY_DURATIONS = [1, 3, 5, 9, 12, 24];

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const uploadToCloudinary = (file) =>
  new Promise((resolve, reject) => {
    const resourceType = file.mimetype.startsWith("video/") ? "video" : "image";

    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "baatein/stories",
        resource_type: resourceType,
        ...(resourceType === "video"
          ? { transformation: [{ quality: "auto" }] }
          : {}),
      },
      (error, result) => {
        if (error) reject(error);
        else resolve(result);
      },
    );

    stream.end(file.buffer);
  });

// CREATE STORY OR SCHEDULE STORY
export const createStory = async (req, res) => {
  let uploaded;

  try {
    if (!req.file) {
      return res.status(400).json({
        message: "Please select an image or video",
      });
    }

    const requestedDuration = req.body?.duration;
    const duration =
      requestedDuration === undefined || requestedDuration === ""
        ? 24
        : Number(requestedDuration);

    if (!Number.isInteger(duration) || !STORY_DURATIONS.includes(duration)) {
      return res.status(400).json({
        message: "Invalid story duration. Choose 1, 3, 5, 9, 12, or 24 hours.",
      });
    }

    const isImage = req.file.mimetype.startsWith("image/");
    const isVideo = req.file.mimetype.startsWith("video/");

    if (!isImage && !isVideo) {
      return res.status(400).json({
        message: "Only images and videos are supported",
      });
    }

    let scheduledAt = null;

    if (req.body?.scheduledAt) {
      scheduledAt = new Date(req.body.scheduledAt);

      if (
        Number.isNaN(scheduledAt.getTime()) ||
        scheduledAt.getTime() <= Date.now()
      ) {
        return res.status(400).json({
          message: "Scheduled time must be a valid future date and time",
        });
      }
    }

    uploaded = await uploadToCloudinary(req.file);

    const audience =
      req.body?.audience === "closeFriends" ? "closeFriends" : "followers";

    let hiddenFrom = req.body?.hiddenFrom || [];

    if (typeof hiddenFrom === "string") {
      try {
        hiddenFrom = JSON.parse(hiddenFrom);
      } catch {
        hiddenFrom = [];
      }
    }

    if (!Array.isArray(hiddenFrom)) hiddenFrom = [];
    hiddenFrom = hiddenFrom.filter(isValidId);

    const isScheduled = Boolean(scheduledAt);

    const story = await Story.create({
      user: req.user._id,
      mediaUrl: uploaded.secure_url,
      mediaType: isVideo ? "video" : "image",
      publicId: uploaded.public_id,
      audience,
      hiddenFrom,
      duration,
      scheduledAt,
      status: isScheduled ? "scheduled" : "published",
      expiresAt: isScheduled
        ? null
        : new Date(Date.now() + duration * 60 * 60 * 1000),
    });

    await story.populate("user", "username profilePicture");

    return res.status(201).json({
      message: isScheduled
        ? "Story scheduled successfully"
        : "Story created successfully",
      story,
    });
  } catch (error) {
    console.error("Story upload error:", error);

    if (uploaded?.public_id) {
      try {
        await cloudinary.uploader.destroy(uploaded.public_id, {
          resource_type: uploaded.resource_type || "image",
        });
      } catch (cleanupError) {
        console.error("Story cleanup error:", cleanupError);
      }
    }

    return res.status(500).json({
      message: "Unable to create story",
    });
  }
};

// AUTOMATICALLY PUBLISH SCHEDULED STORIES
export const publishScheduledStories = async () => {
  try {
    const now = new Date();

    const dueStories = await Story.find({
      status: "scheduled",
      scheduledAt: { $lte: now },
    })
      .select("_id duration")
      .lean();

    for (const story of dueStories) {
      const publishedAt = new Date();

      const result = await Story.updateOne(
        {
          _id: story._id,
          status: "scheduled",
          scheduledAt: { $lte: publishedAt },
        },
        {
          $set: {
            status: "published",
            expiresAt: new Date(
              publishedAt.getTime() + story.duration * 60 * 60 * 1000,
            ),
          },
        },
      );

      if (result.modifiedCount > 0) {
        console.log(`Scheduled story published: ${story._id}`);
      }
    }

    if (dueStories.length > 0) {
      console.log(`Processed ${dueStories.length} scheduled stories`);
    }
  } catch (error) {
    console.error("Scheduled story publishing error:", error);
  }
};

// GET STORIES FROM FOLLOWED USERS, CLOSE FRIENDS, AND YOURSELF
export const getStories = async (req, res) => {
  try {
    const currentUserId = req.user._id;

    const user = await User.findById(currentUserId).select("following").lean();

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const closeFriendOwners = await User.find({
      closeFriends: currentUserId,
      isDeleted: false,
    })
      .select("_id")
      .lean();

    const userIds = [
      ...new Set([
        currentUserId.toString(),
        ...(user.following || []).map((id) => id.toString()),
        ...closeFriendOwners.map((item) => item._id.toString()),
      ]),
    ];

    const now = new Date();

    const stories = await Story.find({
      user: { $in: userIds },
      status: "published",
      expiresAt: { $gt: now },
      hiddenFrom: { $ne: currentUserId },
    })
      .populate({
        path: "user",
        select: "username profilePicture closeFriends isDeleted",
      })
      .sort({ createdAt: 1, _id: 1 })
      .lean();

    const currentUserString = currentUserId.toString();

    const visibleStories = stories
      .filter((story) => {
        if (!story.user || story.user.isDeleted) return false;

        if (story.audience === "closeFriends") {
          return (story.user.closeFriends || []).some(
            (id) => id.toString() === currentUserString,
          );
        }

        return true;
      })
      .map((story) => {
        const isOwner = story.user._id.toString() === currentUserString;

        const viewers = story.viewers || [];

        const uniqueViewerIds = new Set(
          viewers
            .filter((viewer) => viewer.user)
            .map((viewer) => viewer.user.toString()),
        );

        const isViewed = uniqueViewerIds.has(currentUserString);

        return {
          ...story,
          user: {
            _id: story.user._id,
            username: story.user.username,
            profilePicture: story.user.profilePicture,
          },
          isViewed: isOwner || isViewed,
          viewersCount: isOwner ? uniqueViewerIds.size : undefined,
          viewers: undefined,
          hiddenFrom: undefined,
        };
      });

    return res.status(200).json({
      stories: visibleStories,
    });
  } catch (error) {
    console.error("Get stories error:", error);

    return res.status(500).json({
      message: "Unable to load stories",
    });
  }
};

// GET MY SCHEDULED STORIES
export const getScheduledStories = async (req, res) => {
  try {
    const stories = await Story.find({
      user: req.user._id,
      status: "scheduled",
      scheduledAt: { $gt: new Date() },
    })
      .sort({ scheduledAt: 1 })
      .select("-viewers")
      .lean();

    return res.status(200).json({ stories });
  } catch (error) {
    console.error("Get scheduled stories error:", error);

    return res.status(500).json({
      message: "Unable to load scheduled stories",
    });
  }
};

// MARK STORY AS VIEWED
export const viewStory = async (req, res) => {
  try {
    const { storyId } = req.params;
    const viewerId = req.user._id;

    if (!isValidId(storyId)) {
      return res.status(400).json({ message: "Invalid story ID" });
    }

    const story = await Story.findOne({
      _id: storyId,
      status: "published",
      expiresAt: { $gt: new Date() },
    })
      .select("user audience hiddenFrom viewers")
      .lean();

    if (!story) {
      return res.status(404).json({
        message: "Story not found or expired",
      });
    }

    if (story.user.toString() === viewerId.toString()) {
      return res.status(200).json({
        message: "You cannot view your own story as a viewer",
        viewed: false,
      });
    }

    if (
      (story.hiddenFrom || []).some(
        (id) => id.toString() === viewerId.toString(),
      )
    ) {
      return res.status(404).json({ message: "Story not found." });
    }

    if (story.audience === "closeFriends") {
      const isCloseFriend = await User.exists({
        _id: story.user,
        closeFriends: viewerId,
      });

      if (!isCloseFriend) {
        return res.status(403).json({
          message: "This story is for close friends only.",
        });
      }
    }

    const viewedAt = new Date();

    const alreadyViewed = (story.viewers || []).some(
      (viewer) => viewer.user?.toString() === viewerId.toString(),
    );

    if (alreadyViewed) {
      await Story.updateOne(
        {
          _id: storyId,
          status: "published",
          expiresAt: { $gt: new Date() },
          "viewers.user": viewerId,
        },
        {
          $set: {
            "viewers.$[viewer].viewedAt": viewedAt,
          },
        },
        {
          arrayFilters: [{ "viewer.user": viewerId }],
        },
      );
    } else {
      await Story.updateOne(
        {
          _id: storyId,
          status: "published",
          expiresAt: { $gt: new Date() },
          "viewers.user": { $ne: viewerId },
        },
        {
          $push: {
            viewers: { user: viewerId, viewedAt },
          },
        },
      );
    }

    return res.status(200).json({
      message: "Story view recorded",
      viewed: true,
      viewedAt,
    });
  } catch (error) {
    console.error("Story view error:", error);

    return res.status(500).json({
      message: "Unable to record story view",
    });
  }
};

// GET STORY VIEWERS (ONLY STORY OWNER)
export const getStoryViewers = async (req, res) => {
  try {
    const { storyId } = req.params;

    if (!isValidId(storyId)) {
      return res.status(400).json({ message: "Invalid story ID" });
    }

    const story = await Story.findOne({
      _id: storyId,
      status: "published",
      expiresAt: { $gt: new Date() },
    })
      .select("user viewers")
      .populate({
        path: "viewers.user",
        select: "username profilePicture",
      })
      .lean();

    if (!story) {
      return res.status(404).json({
        message: "Story not found or expired",
      });
    }

    if (story.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        message: "You cannot view this story's viewer history",
      });
    }

    const uniqueViewers = new Map();

    for (const viewer of story.viewers || []) {
      if (!viewer.user) continue;

      const viewerId = viewer.user._id.toString();
      const existing = uniqueViewers.get(viewerId);

      if (
        !existing ||
        new Date(viewer.viewedAt) > new Date(existing.viewedAt)
      ) {
        uniqueViewers.set(viewerId, viewer);
      }
    }

    const viewers = Array.from(uniqueViewers.values())
      .sort((a, b) => new Date(b.viewedAt) - new Date(a.viewedAt))
      .map((viewer) => ({
        _id: viewer.user._id,
        username: viewer.user.username,
        profilePicture: viewer.user.profilePicture,
        viewedAt: viewer.viewedAt,
      }));

    return res.status(200).json({
      totalViews: viewers.length,
      viewers,
    });
  } catch (error) {
    console.error("Get story viewers error:", error);

    return res.status(500).json({
      message: "Unable to load story viewers",
    });
  }
};

// DELETE STORY OR CANCEL SCHEDULED STORY
export const deleteStory = async (req, res) => {
  try {
    const { storyId } = req.params;

    if (!isValidId(storyId)) {
      return res.status(400).json({ message: "Invalid story ID" });
    }

    const story = await Story.findById(storyId).select(
      "user publicId mediaType status",
    );

    if (!story) {
      return res.status(404).json({ message: "Story not found" });
    }

    if (story.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        message: "You cannot delete this story",
      });
    }

    try {
      await cloudinary.uploader.destroy(story.publicId, {
        resource_type: story.mediaType === "video" ? "video" : "image",
      });
    } catch (cloudinaryError) {
      console.error("Story Cloudinary delete error:", cloudinaryError);
    }

    const wasScheduled = story.status === "scheduled";

    await story.deleteOne();

    return res.status(200).json({
      message: wasScheduled
        ? "Scheduled story cancelled successfully"
        : "Story deleted successfully",
    });
  } catch (error) {
    console.error("Delete story error:", error);

    return res.status(500).json({
      message: "Unable to delete story",
    });
  }
};
