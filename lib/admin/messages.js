import "server-only";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { ContactMessage, User } from "@/lib/models";
import { getOrCreateSellerConversation, sendMessage } from "@/lib/chat";
import { serialize } from "@/lib/serialize";
import { ADMIN_PAGE_SIZE, AdminError, pageNum } from "./common";

/** Who sent a message, matched by email to an account. */
export const MESSAGE_SENDERS = { buyer: "Buyers", seller: "Sellers", visitor: "Visitors" };

/** Pipeline stages adding `who` (buyer|seller|admin|visitor) and `account`. */
const withSender = [
  {
    $lookup: {
      from: "users",
      let: { e: { $toLower: "$email" } },
      pipeline: [{ $match: { $expr: { $eq: ["$email", "$$e"] } } }, { $project: { role: 1, name: 1, storeName: 1 } }, { $limit: 1 }],
      as: "account",
    },
  },
  { $addFields: { account: { $arrayElemAt: ["$account", 0] } } },
  {
    $addFields: {
      who: {
        $switch: {
          branches: [
            { case: { $eq: ["$account.role", "SELLER"] }, then: "seller" },
            { case: { $eq: ["$account.role", "BUYER"] }, then: "buyer" },
            { case: { $eq: ["$account.role", "ADMIN"] }, then: "admin" },
          ],
          default: "visitor",
        },
      },
    },
  },
];

/**
 * Contact-form inbox, unread first. Each message is matched (by email) to a
 * buyer or seller account when there is one, so admins can answer in chat.
 * @param {{ filter?: "unread"|"all", who?: string, page?: number }} opts
 */
export async function listMessages({ filter, who, page } = {}) {
  await connectDB();
  const where = filter === "unread" ? { read: false } : {};
  const p = pageNum(page);
  const byWho = MESSAGE_SENDERS[who] ? [{ $match: { who } }] : [];
  const [[res], unread, counts] = await Promise.all([
    ContactMessage.aggregate([
      { $match: where },
      ...withSender,
      ...byWho,
      {
        $facet: {
          items: [{ $sort: { read: 1, createdAt: -1 } }, { $skip: (p - 1) * ADMIN_PAGE_SIZE }, { $limit: ADMIN_PAGE_SIZE }],
          total: [{ $count: "n" }],
        },
      },
    ]),
    ContactMessage.countDocuments({ read: false }),
    ContactMessage.aggregate([{ $match: where }, ...withSender, { $group: { _id: "$who", n: { $sum: 1 } } }]),
  ]);
  const total = res.total[0]?.n ?? 0;
  return {
    items: serialize(res.items),
    total,
    unread,
    counts: Object.fromEntries(counts.map((c) => [c._id, c.n])),
    page: p,
    pages: Math.ceil(total / ADMIN_PAGE_SIZE),
  };
}

/**
 * Answer a contact message in the sender's support chat (buyers and sellers
 * only), and mark the message read.
 * @param {{ messageId: string, text: string, admin: { id: string, name: string } }} input
 * @returns {Promise<{ message: Object, conversation: Object, buyerId: string }>}
 */
export async function replyToMessageInChat({ messageId, text, admin }) {
  await connectDB();
  if (!mongoose.isValidObjectId(messageId)) throw new AdminError("Message not found.");
  const body = String(text ?? "").trim();
  if (!body) throw new AdminError("Write a reply first.");
  const msg = await ContactMessage.findById(messageId).select("email").lean();
  if (!msg) throw new AdminError("Message not found.");
  const user = await User.findOne({ email: String(msg.email).toLowerCase(), role: { $in: ["BUYER", "SELLER"] } }).select("role").lean();
  if (!user) throw new AdminError("This person has no buyer or seller account, so reply by email or WhatsApp.");
  const conv = await getOrCreateSellerConversation(String(user._id), user.role);
  const sent = await sendMessage({ id: admin.id, role: "ADMIN", name: admin.name }, { conversationId: String(conv._id), body });
  await ContactMessage.updateOne({ _id: messageId }, { $set: { read: true } });
  return sent;
}

/**
 * Mark a message read or unread.
 * @param {string} id
 * @param {boolean} read
 */
export async function setMessageRead(id, read) {
  await connectDB();
  if (!mongoose.isValidObjectId(id)) throw new AdminError("Message not found.");
  const res = await ContactMessage.updateOne({ _id: id }, { $set: { read } });
  if (!res.matchedCount) throw new AdminError("Message not found.");
}

/** @param {string} id */
export async function deleteMessage(id) {
  await connectDB();
  if (!mongoose.isValidObjectId(id)) throw new AdminError("Message not found.");
  const res = await ContactMessage.deleteOne({ _id: id });
  if (!res.deletedCount) throw new AdminError("Message not found.");
}
