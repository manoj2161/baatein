import mongoose from "mongoose";

const STORY_DURATIONS = [1, 3, 5, 9, 12, 24];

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

    duration: {
      type: Number,
      enum: STORY_DURATIONS,
      default: 24,
    },

    // scheduledAt is null for stories posted immediately.
    scheduledAt: {
      type: Date,
      default: null,
    },

    // Only published stories are visible to other users.
    status: {
      type: String,
      enum: ["scheduled", "published"],
      default: "published",
      index: true,
    },

    expiresAt: {
      type: Date,
      default: null,
      index: { expires: 0 },
    },
  },
  { timestamps: true },
);

// Set expiry when a story is published.
storySchema.pre("validate", function () {
  if (this.status === "published" && !this.expiresAt) {
    this.expiresAt = new Date(Date.now() + this.duration * 60 * 60 * 1000);
  }

  // Scheduled stories must not expire before publication.
  if (this.status === "scheduled") {
    this.expiresAt = null;
  }
});

// Find active stories belonging to selected users.
storySchema.index({ user: 1, status: 1, expiresAt: 1, createdAt: 1 });

// Find stories by user, newest first.
storySchema.index({ user: 1, createdAt: -1 });

// Find scheduled stories that are ready for publication.
storySchema.index({ status: 1, scheduledAt: 1 });

// Find a viewer's records within a story.
storySchema.index({ _id: 1, "viewers.user": 1 });

const Story = mongoose.model("Story", storySchema);

export default Story;
