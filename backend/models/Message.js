import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
  {
    conversation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Conversation",
      required: true,
    },

    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    text: {
      type: String,
      trim: true,
      maxlength: 5000,
      default: "",
    },

    mediaUrl: {
      type: String,
      default: "",
    },

    mediaType: {
      type: String,
      enum: ["image", "video", "none"],
      default: "none",
    },

    isRead: {
      type: Boolean,
      default: false,
    },

    readAt: {
      type: Date,
      default: null,
    },

    deletedFor: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    isDeletedForEveryone: {
      type: Boolean,
      default: false,
    },

    deletedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
);

// Load conversation messages in chronological order.
messageSchema.index({
  conversation: 1,
  createdAt: -1,
});

// Find unread messages in a conversation.
messageSchema.index({
  conversation: 1,
  isRead: 1,
  sender: 1,
});

// Find messages hidden by a particular user.
messageSchema.index({
  conversation: 1,
  deletedFor: 1,
  createdAt: -1,
});

const Message = mongoose.model("Message", messageSchema);

export default Message;
