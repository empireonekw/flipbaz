import mongoose from "mongoose";
import { ChatMessage, CHAT_MAX_LENGTH } from "./models/ChatMessage.js";
import { Conversation } from "./models/Conversation.js";
import { User } from "./models/User.js";
import { notify } from "./notifications.js";

/**
 * Support chat data layer. Used by the Socket.IO server (server.js) and by
 * admin pages, so it only uses plain relative imports.
 *
 * Every function takes the acting user (`{ id, role, name }`) and enforces
 * access itself: buyers only ever see their own conversation.
 */

/** Accounts that have their own support chat (everyone else is ADMIN or not allowed). */
export const CHAT_MEMBER_ROLES = ["BUYER", "SELLER"];
const isMember = (actor) => CHAT_MEMBER_ROLES.includes(actor?.role);

/** Error whose message is safe to send to the client. */
export class ChatError extends Error {}

const HISTORY_LIMIT = 50;

/** Shape a message for the wire. */
export function toWire(m) {
  return {
    _id: String(m._id),
    conversation: String(m.conversation),
    role: m.role,
    senderName: m.senderName,
    body: m.body ?? "",
    image: m.image || null,
    createdAt: new Date(m.createdAt).toISOString(),
  };
}

/** Shape a conversation for the admin inbox. */
function convToWire(c) {
  return {
    _id: String(c._id),
    buyer: c.buyer && typeof c.buyer === "object" && c.buyer.name
      ? { _id: String(c.buyer._id), name: c.buyer.name, email: c.buyer.email, storeName: c.buyer.storeName ?? "" }
      : { _id: String(c.buyer) },
    lastMessage: c.lastMessage?.body
      ? { body: c.lastMessage.body, role: c.lastMessage.role, at: new Date(c.lastMessage.at).toISOString() }
      : null,
    // The account's current role decides the inbox tab (older threads have no kind).
    kind: (c.buyer && typeof c.buyer === "object" && c.buyer.role ? c.buyer.role : c.kind) === "SELLER" ? "SELLER" : "BUYER",
    adminUnread: c.adminUnread ?? 0,
    buyerUnread: c.buyerUnread ?? 0,
    status: c.status,
  };
}

/**
 * A buyer's or seller's own conversation (created on first use).
 * @param {string} userId
 * @param {"BUYER"|"SELLER"} [kind]
 */
export async function getOrCreateSellerConversation(userId, kind = "BUYER") {
  const conv = await Conversation.findOneAndUpdate(
    { buyer: userId },
    { $setOnInsert: { buyer: userId, kind } },
    { upsert: true, returnDocument: "after" }
  ).lean();
  // Older threads have no kind; fix it the first time a seller uses theirs.
  if (kind === "SELLER" && conv.kind !== "SELLER") {
    await Conversation.updateOne({ _id: conv._id }, { $set: { kind } });
    conv.kind = kind;
  }
  return conv;
}

/**
 * Resolve which conversation an actor may use.
 * Buyers: always their own. Admins: the id they ask for.
 */
async function resolveConversation(actor, conversationId) {
  if (isMember(actor)) {
    const own = await getOrCreateSellerConversation(actor.id, actor.role);
    // A buyer never picks a conversation. If one is named and it isn't theirs,
    // the request came from a page meant for someone else (e.g. the admin inbox
    // on a connection that is still signed in as a buyer): refuse it rather
    // than quietly posting into the buyer's own chat.
    if (conversationId && String(conversationId) !== String(own._id)) {
      throw new ChatError("This chat belongs to a different account. Reload the page and sign in again.");
    }
    return own;
  }
  if (actor.role !== "ADMIN") throw new ChatError("Not allowed.");
  if (!mongoose.isValidObjectId(conversationId)) throw new ChatError("Conversation not found.");
  const conv = await Conversation.findById(conversationId).lean();
  if (!conv) throw new ChatError("Conversation not found.");
  return conv;
}

/**
 * Recent messages, oldest first, and mark them read for the actor's side.
 * @param {{ id: string, role: string }} actor
 * @param {string} [conversationId]  admins only
 * @param {string} [before]          ISO date for loading older messages
 */
export async function getHistory(actor, conversationId, before) {
  const conv = await resolveConversation(actor, conversationId);
  const where = { conversation: conv._id };
  if (before && !Number.isNaN(Date.parse(before))) where.createdAt = { $lt: new Date(before) };
  const docs = await ChatMessage.find(where).sort({ createdAt: -1 }).limit(HISTORY_LIMIT + 1).lean();
  const hasMore = docs.length > HISTORY_LIMIT;
  const messages = docs.slice(0, HISTORY_LIMIT).reverse().map(toWire);
  await markRead(actor, conv._id);
  return { conversationId: String(conv._id), messages, hasMore };
}

/**
 * Reset the unread counter for the actor's side.
 * @param {{ role: string }} actor
 * @param {string|import("mongoose").Types.ObjectId} conversationId
 */
export async function markRead(actor, conversationId) {
  const field = actor.role === "ADMIN" ? "adminUnread" : "buyerUnread";
  await Conversation.updateOne({ _id: conversationId }, { $set: { [field]: 0 } });
}

/**
 * Save a message and update the conversation summary.
 * Admin replies also drop a (de-duplicated) "Support replied" update in the
 * buyer's feed.
 *
 * @param {{ id: string, role: string, name: string }} actor
 * @param {{ conversationId?: string, body?: string, image?: string }} input
 *   image: an "/uploads/chat/…" URL already saved by the upload route
 * @returns {Promise<{ message: Object, conversation: Object, buyerId: string }>}
 */
export async function sendMessage(actor, { conversationId, body, image }) {
  const text = String(body ?? "").replace(/\r\n/g, "\n").trim();
  const photo = typeof image === "string" && /^\/uploads\/chat\/[A-Za-z0-9._-]+$/.test(image) ? image : null;
  if (!text && !photo) throw new ChatError("Message is empty.");
  if (text.length > CHAT_MAX_LENGTH) throw new ChatError(`Keep messages under ${CHAT_MAX_LENGTH} characters.`);

  const conv = await resolveConversation(actor, conversationId);
  const msg = await ChatMessage.create({
    conversation: conv._id,
    sender: actor.id,
    role: actor.role,
    senderName: actor.role === "ADMIN" ? "Flip Baz team" : actor.name,
    body: text,
    ...(photo ? { image: photo } : {}),
  });
  const preview = text || "Sent a photo";

  const unreadField = actor.role === "ADMIN" ? "buyerUnread" : "adminUnread";
  const updated = await Conversation.findByIdAndUpdate(
    conv._id,
    {
      $set: { lastMessage: { body: preview.slice(0, 200), role: actor.role, at: msg.createdAt }, status: "OPEN" },
      $inc: { [unreadField]: 1 },
    },
    { returnDocument: "after" }
  )
    .populate("buyer", "name email storeName role")
    .lean();

  const buyerId = String(conv.buyer);
  if (actor.role === "ADMIN") {
    await notify(buyerId, {
      type: "SUPPORT_REPLY",
      title: "Support replied",
      body: preview.slice(0, 160),
      href: (updated?.buyer?.role ?? conv.kind) === "SELLER" ? "/seller?chat=open" : "/dashboard?chat=open",
      key: `chat:${conv._id}`,
    });
  }
  return { message: toWire(msg), conversation: convToWire(updated), buyerId };
}

/**
 * Admin inbox: conversations with the newest message first.
 * @param {{ role: string }} actor
 * @param {{ q?: string }} [opts]
 */
export async function listConversations(actor, { q } = {}) {
  if (actor.role !== "ADMIN") throw new ChatError("Not allowed.");
  const where = { "lastMessage.at": { $exists: true } };
  const search = String(q ?? "").trim().slice(0, 60);
  if (search) {
    const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    const buyers = await User.find({ role: { $in: CHAT_MEMBER_ROLES }, $or: [{ name: rx }, { email: rx }, { storeName: rx }] }).select("_id").limit(100).lean();
    where.buyer = { $in: buyers.map((s) => s._id) };
  }
  const convs = await Conversation.find(where).sort({ "lastMessage.at": -1 }).limit(100).populate("buyer", "name email storeName role").lean();
  return convs.map(convToWire);
}

/**
 * Buyer's unread count (for the chat bubble badge).
 * @param {string} buyerId
 */
export async function buyerUnreadCount(buyerId) {
  const c = await Conversation.findOne({ buyer: buyerId }).select("buyerUnread").lean();
  return c?.buyerUnread ?? 0;
}

/** Total unread across all conversations (admin nav badge). */
export async function adminUnreadTotal() {
  const [r] = await Conversation.aggregate([{ $group: { _id: null, n: { $sum: "$adminUnread" } } }]);
  return r?.n ?? 0;
}
