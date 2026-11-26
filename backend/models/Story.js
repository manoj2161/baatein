import mongoose from "mongoose";

const storySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    mediaUrl: {
      type: String,
      required: true,
    },

    mediaType: {
      type: String,
      enum: ["image", "video"],
      required: true,
    },

    publicId: {
      type: String,
      required: true,
    },

    audience: {
      type: String,
      enum: ["followers", "closeFriends"],
      default: "followers",
    },

    hiddenFrom: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    viewers: [
      {
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true,
        },

        viewedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],

    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 24 * 60 * 60 * 1000),
      expires: 0,
    },
  },
  { timestamps: true },
);

// Find active stories belonging to selected users.
storySchema.index({ user: 1, expiresAt: 1, createdAt: 1 });

// Find stories by user, newest first.
storySchema.index({ user: 1, createdAt: -1 });

// Find a viewer's records within a story.
storySchema.index({ _id: 1, "viewers.user": 1 });

const Story = mongoose.model("Story", storySchema);

export default Story;
