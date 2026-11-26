import mongoose from "mongoose";

const unsentReplySchema = new mongoose.Schema(
  {
    // Private: never expose in anonymous API responses.
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    unsent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Unsent",
      required: true,
    },

    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },

    // Replies are anonymous in the first version.
    isAnonymous: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true },
);

// Efficiently retrieve replies for an Unsent post chronologically.
unsentReplySchema.index({
  unsent: 1,
  createdAt: 1,
  _id: 1,
});

// Supports queries that retrieve or delete replies by author.
unsentReplySchema.index({
  author: 1,
});

const UnsentReply = mongoose.model("UnsentReply", unsentReplySchema);

export default UnsentReply;
