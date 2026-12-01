import User from "../models/User.js";

const isValidExpoToken = (token) =>
  typeof token === "string" &&
  /^(ExponentPushToken|ExpoPushToken)\[.+\]$/.test(token);

// Register or update a device token.
export const registerPushToken = async (req, res) => {
  try {
    const { token, platform = "android", deviceId = null } = req.body;

    if (!isValidExpoToken(token)) {
      return res.status(400).json({
        message: "Invalid Expo push token",
      });
    }

    if (!["android", "ios"].includes(platform)) {
      return res.status(400).json({
        message: "Unsupported platform",
      });
    }

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    // Remove duplicate token before saving.
    user.pushTokens = user.pushTokens.filter((item) => item.token !== token);

    user.pushTokens.push({
      token,
      platform,
      deviceId,
      updatedAt: new Date(),
    });

    await user.save();

    return res.status(200).json({
      message: "Push token registered successfully",
    });
  } catch (error) {
    console.error("Register push token error:", error);

    return res.status(500).json({
      message: "Unable to register push token",
    });
  }
};

// Remove a device token.
export const removePushToken = async (req, res) => {
  try {
    const { token } = req.body;

    if (!token) {
      return res.status(400).json({
        message: "Push token is required",
      });
    }

    await User.updateOne(
      { _id: req.user._id },
      { $pull: { pushTokens: { token } } },
    );

    return res.status(200).json({
      message: "Push token removed successfully",
    });
  } catch (error) {
    console.error("Remove push token error:", error);

    return res.status(500).json({
      message: "Unable to remove push token",
    });
  }
};
