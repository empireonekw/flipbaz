import mongoose from "mongoose";
import { defineModel } from "./define.js";

const { Schema } = mongoose;

/**
 * A support chat thread. Each buyer or seller has one ongoing thread with the
 * Flip Baz team; any admin can answer it. (`buyer` holds the account either
 * way; `kind` says which, so the admin inbox can split them. Missing = BUYER.)
 *
 * @typedef {Object} Conversation
 * @property {import("mongoose").Types.ObjectId} buyer
 * @property {{ body: string, role: "BUYER"|"ADMIN", at: Date }} [lastMessage]
 * @property {number} buyerUnread   messages from admins the buyer hasn't seen
 * @property {number} adminUnread    messages from the buyer no admin has seen
 * @property {"OPEN"|"RESOLVED"} status
 */
const ConversationSchema = new Schema(
  {
    buyer: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    kind: { type: String, enum: ["BUYER", "SELLER"], default: "BUYER", index: true },
    lastMessage: {
      body: String,
      role: { type: String, enum: ["BUYER", "SELLER", "ADMIN"] },
      at: Date,
    },
    buyerUnread: { type: Number, default: 0, min: 0 },
    adminUnread: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: ["OPEN", "RESOLVED"], default: "OPEN", index: true },
  },
  { timestamps: true }
);

ConversationSchema.index({ "lastMessage.at": -1 });

export const Conversation = defineModel("Conversation", ConversationSchema);
export default Conversation;
