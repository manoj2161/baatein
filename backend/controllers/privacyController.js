import mongoose from "mongoose";
import User from "../models/User.js";

const allowedSettings = new Set([
  "privateAccount", "hideFollowersList", "hideFollowingList", "hideFromSearch",
  "showActivityStatus", "showLastSeen", "readReceipts", "typingIndicators",
  "whoCanMessage", "whoCanAddToGroups", "storyReplies", "allowStorySharing",
  "allowStoryMentions", "whoCanComment", "whoCanMention", "whoCanTag",
  "manuallyApproveTags", "hideLikeCounts", "allowPostSharing",
]);
const enumValues = {
  whoCanMessage: ["everyone", "followers", "nobody"],
  whoCanAddToGroups: ["everyone", "followers", "nobody"],
  storyReplies: ["everyone", "followers", "nobody"],
  allowStoryMentions: ["everyone", "followers", "nobody"],
  whoCanComment: ["everyone", "followers", "nobody"],
  whoCanMention: ["everyone", "followers", "nobody"],
  whoCanTag: ["everyone", "followers", "nobody"],
};

export const getPrivacySettings = async (req, res) => {
  const user = await User.findById(req.user._id).select("privacySettings closeFriends restrictedUsers hiddenWords");
  return res.json({
    settings: user.privacySettings,
    closeFriends: user.closeFriends,
    restrictedUsers: user.restrictedUsers,
    hiddenWords: user.hiddenWords,
  });
};

export const updatePrivacySettings = async (req, res) => {
  try {
    const updates = req.body?.settings;
    if (!updates || typeof updates !== "object" || Array.isArray(updates)) {
      return res.status(400).json({ message: "Settings object is required." });
    }
    const safeUpdates = {};
    for (const [key, value] of Object.entries(updates)) {
      if (!allowedSettings.has(key)) continue;
      if (enumValues[key] && !enumValues[key].includes(value)) {
        return res.status(400).json({ message: `Invalid value for ${key}.` });
      }
      if (typeof value !== (enumValues[key] ? "string" : "boolean")) {
        return res.status(400).json({ message: `Invalid value for ${key}.` });
      }
      safeUpdates[`privacySettings.${key}`] = value;
    }
    if (!Object.keys(safeUpdates).length) {
      return res.status(400).json({ message: "No valid privacy settings supplied." });
    }
    const user = await User.findByIdAndUpdate(
      req.user._id, { $set: safeUpdates }, { new: true, runValidators: true }
    ).select("privacySettings");
    return res.json({ message: "Privacy settings updated.", settings: user.privacySettings });
  } catch (error) {
    console.error("Update privacy settings error:", error);
    return res.status(500).json({ message: "Unable to update privacy settings." });
  }
};

export const updatePrivacyList = async (req, res) => {
  try {
    const { list, userId, action } = req.body || {};
    const fieldMap = { closeFriends: "closeFriends", restrictedUsers: "restrictedUsers" };
    const field = fieldMap[list];
    if (!field || !mongoose.Types.ObjectId.isValid(userId) || !["add", "remove"].includes(action)) {
      return res.status(400).json({ message: "Invalid privacy list operation." });
    }
    if (userId.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: "You cannot add yourself." });
    }
    const target = await User.findById(userId).select("_id isDeleted");
    if (!target || target.isDeleted) return res.status(404).json({ message: "User not found." });
    const update = action === "add" ? { $addToSet: { [field]: userId } } : { $pull: { [field]: userId } };
    const user = await User.findByIdAndUpdate(req.user._id, update, { new: true }).select(field);
    return res.json({ message: "Privacy list updated.", users: user[field] });
  } catch (error) {
    console.error("Update privacy list error:", error);
    return res.status(500).json({ message: "Unable to update privacy list." });
  }
};

export const updateHiddenWords = async (req, res) => {
  try {
    const words = req.body?.words;
    if (!Array.isArray(words) || words.length > 100 || words.some((w) => typeof w !== "string" || !w.trim() || w.trim().length > 40)) {
      return res.status(400).json({ message: "Provide up to 100 valid hidden words (40 characters each)." });
    }
    const normalized = [...new Set(words.map((word) => word.trim().toLowerCase()))];
    const user = await User.findByIdAndUpdate(req.user._id, { $set: { hiddenWords: normalized } }, { new: true }).select("hiddenWords");
    return res.json({ message: "Hidden words updated.", words: user.hiddenWords });
  } catch (error) {
    console.error("Update hidden words error:", error);
    return res.status(500).json({ message: "Unable to update hidden words." });
  }
};
