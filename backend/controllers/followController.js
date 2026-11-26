import User from "../models/User.js";
import createNotification from "../utils/createNotification.js";

// FOLLOW USER
export const followUser = async (req, res) => {
  try {
    const targetUserId = req.params.userId;
    const currentUserId = req.user._id;

    if (targetUserId === currentUserId.toString()) {
      return res.status(400).json({
        message: "You cannot follow yourself.",
      });
    }

    const [currentUser, targetUser] = await Promise.all([
      User.findById(currentUserId),
      User.findById(targetUserId),
    ]);

    if (!targetUser || !currentUser) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    // CHECK BLOCK STATUS
    const blockedByCurrentUser = currentUser.blockedUsers?.some(
      (id) => id.toString() === targetUserId.toString(),
    );

    const blockedByTargetUser = targetUser.blockedUsers?.some(
      (id) => id.toString() === currentUserId.toString(),
    );

    if (blockedByCurrentUser || blockedByTargetUser) {
      return res.status(403).json({
        message: "You cannot follow this user.",
      });
    }

    if (targetUser.privacySettings?.privateAccount) {
      const alreadyRequested = (targetUser.followRequests || []).some(
        (id) => id.toString() === currentUserId.toString(),
      );
      if (alreadyRequested) {
        return res.status(200).json({ message: "Follow request already sent.", requested: true });
      }
      targetUser.followRequests.addToSet(currentUserId);
      await targetUser.save();

      // Notify the private account owner that someone requested to follow them.
      createNotification({
        recipient: targetUserId,
        sender: currentUserId,
        type: "follow_request",
        message: "requested to follow you",
        io: req.app.get("io"),
      }).catch((error) => {
        console.error("Follow request notification error:", error);
      });

      return res.status(202).json({ message: "Follow request sent.", requested: true });
    }

    const alreadyFollowing = currentUser.following.some(
      (id) => id.toString() === targetUserId.toString(),
    );

    if (alreadyFollowing) {
      return res.status(400).json({
        message: "Already following this user.",
      });
    }

    await Promise.all([
      User.findByIdAndUpdate(currentUserId, {
        $addToSet: { following: targetUserId },
      }),
      User.findByIdAndUpdate(targetUserId, {
        $addToSet: { followers: currentUserId },
      }),
    ]);

    // CREATE AND SEND REAL-TIME NOTIFICATION
    createNotification({
      recipient: targetUserId,
      sender: currentUserId,
      type: "follow",
      message: "started following you",
      io: req.app.get("io"),
    }).catch((error) => {
      console.error("Notification error:", error);
    });

    return res.status(200).json({
      message: "User followed successfully.",
    });
  } catch (error) {
    console.error("Follow error:", error);

    return res.status(500).json({
      message: "Unable to follow user.",
    });
  }
};

// UNFOLLOW USER
export const unfollowUser = async (req, res) => {
  try {
    const targetUserId = req.params.userId;
    const currentUserId = req.user._id;

    if (targetUserId === currentUserId.toString()) {
      return res.status(400).json({
        message: "You cannot unfollow yourself.",
      });
    }

    const targetUser = await User.findById(targetUserId);

    if (!targetUser) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    await Promise.all([
      User.findByIdAndUpdate(currentUserId, {
        $pull: { following: targetUserId },
      }),
      User.findByIdAndUpdate(targetUserId, {
        $pull: { followers: currentUserId },
      }),
    ]);

    return res.status(200).json({
      message: "User unfollowed successfully.",
    });
  } catch (error) {
    console.error("Unfollow error:", error);

    return res.status(500).json({
      message: "Unable to unfollow user.",
    });
  }
};

// GET USER FOLLOWERS
export const getFollowers = async (req, res) => {
  try {
    const user = await User.findById(req.params.userId)
      .populate("followers", "username fullName profilePicture bio status")
      .select("followers privacySettings");

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    const isSelf = user._id.toString() === req.user._id.toString();
    const isFollower = user.followers.some((entry) => entry._id?.toString() === req.user._id.toString() || entry.toString?.() === req.user._id.toString());
    if (!isSelf && (user.privacySettings?.hideFollowersList || (user.privacySettings?.privateAccount && !isFollower))) {
      return res.status(403).json({ message: "This followers list is private." });
    }
    return res.status(200).json({
      users: user.followers,
      count: user.followers.length,
    });
  } catch (error) {
    console.error("Get followers error:", error);

    return res.status(500).json({
      message: "Unable to fetch followers.",
    });
  }
};

// GET USER FOLLOWING
export const getFollowing = async (req, res) => {
  try {
    const user = await User.findById(req.params.userId)
      .populate("following", "username fullName profilePicture bio status")
      .select("following privacySettings");

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    const isSelf = user._id.toString() === req.user._id.toString();
    const isFollower = await User.exists({ _id: user._id, followers: req.user._id });
    if (!isSelf && (user.privacySettings?.hideFollowingList || (user.privacySettings?.privateAccount && !isFollower))) {
      return res.status(403).json({ message: "This following list is private." });
    }
    return res.status(200).json({
      users: user.following,
      count: user.following.length,
    });
  } catch (error) {
    console.error("Get following error:", error);

    return res.status(500).json({
      message: "Unable to fetch following.",
    });
  }
};

// GET PENDING FOLLOW REQUESTS
export const getFollowRequests = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).populate("followRequests", "_id username fullName profilePicture");
    return res.json({ users: user.followRequests || [] });
  } catch (error) {
    console.error("Get follow requests error:", error);
    return res.status(500).json({ message: "Unable to fetch follow requests." });
  }
};

// ACCEPT OR REJECT A FOLLOW REQUEST
export const respondToFollowRequest = async (req, res) => {
  try {
    const { requesterId } = req.params;
    const { action } = req.body || {};
    if (!["accept", "reject"].includes(action)) return res.status(400).json({ message: "Invalid action." });
    const target = await User.findById(req.user._id);
    const requester = await User.findById(requesterId);
    if (!target || !requester) return res.status(404).json({ message: "User not found." });
    const exists = target.followRequests.some((id) => id.toString() === requesterId);
    if (!exists) return res.status(404).json({ message: "Follow request not found." });
    target.followRequests.pull(requesterId);
    if (action === "accept") {
      target.followers.addToSet(requesterId);
      requester.following.addToSet(target._id);
      await requester.save();
    }
    await target.save();
    return res.json({ message: action === "accept" ? "Follow request accepted." : "Follow request rejected." });
  } catch (error) {
    console.error("Respond to follow request error:", error);
    return res.status(500).json({ message: "Unable to update follow request." });
  }
};
