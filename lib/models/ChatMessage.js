import mongoose from "mongoose";
import { defineModel } from "./define.js";

const { Schema } = mongoose;

/** Max characters per chat message. */
export const CHAT_MAX_LENGTH = 2000;

/**
 * One message in a support conversation: text (rendered as text, never as
 * HTML), a photo (e.g. a screenshot, saved in the private `chat` upload
 * folder), or a photo with a caption.
 *
 * @typedef {Object} ChatMessage
 * @property {import("mongoose").Types.ObjectId} conversation
 * @property {import("mongoose").Types.ObjectId} sender
 * @property {"BUYER"|"SELLER"|"ADMIN"} role
 * @property {string} senderName  snapshot for display
 * @property {string} [body]   empty for a photo without caption
 * @property {string} [image]  "/uploads/chat/<name>"
 */
const ChatMessageSchema = new Schema(
  {
    conversation: { type: Schema.Types.ObjectId, ref: "Conversation", required: true },
    sender: { type: Schema.Types.ObjectId, ref: "User", required: true },
    role: { type: String, enum: ["BUYER", "SELLER", "ADMIN"], required: true },
    senderName: { type: String, trim: true, maxlength: 80 },
    body: {
      type: String,
      trim: true,
      maxlength: CHAT_MAX_LENGTH,
      default: "",
      validate: { validator: function (v) { return Boolean(v) || Boolean(this.image); }, message: "Message is empty." },
    },
    image: { type: String, trim: true, maxlength: 200 },
  },
  { timestamps: true }
);

ChatMessageSchema.index({ conversation: 1, createdAt: -1 });

export const ChatMessage = defineModel("ChatMessage", ChatMessageSchema);
export default ChatMessage;
