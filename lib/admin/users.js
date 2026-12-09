import "server-only";
import { connectDB } from "@/lib/db";
import {
  ChatMessage,
  Conversation,
  Membership,
  Notification,
  Order,
  Payment,
  Product,
  ProductRequest,
  SavedProduct,
  SellerPayout,
  ServiceRequest,
  User,
} from "@/lib/models";
import { serialize } from "@/lib/serialize";
import { deleteStoredFile } from "@/lib/storage";
import { ADMIN_PAGE_SIZE, AdminError, assertId, escapeRegex, pageNum } from "./common";

/** Roles shown as tabs on Admin → Users. */
export const USER_ROLES = ["BUYER", "SELLER", "ADMIN"];

/**
 * How many accounts there are per role, for the Users tabs.
 * @returns {Promise<{ ALL: number, BUYER: number, SELLER: number, ADMIN: number }>}
 */
export async function countUsersByRole() {
  await connectDB();
  const rows = await User.aggregate([{ $group: { _id: "$role", n: { $sum: 1 } } }]);
  const counts = { ALL: 0, BUYER: 0, SELLER: 0, ADMIN: 0 };
  for (const r of rows) {
    counts.ALL += r.n;
    if (r._id in counts) counts[r._id] = r.n;
  }
  return counts;
}

/**
 * Every account (or one role), newest first, with a search over name, email,
 * phone, city and shop name. Only list fields are read (never password data).
 * @param {{ q?: string, role?: string, page?: number|string }} filters
 */
export async function listUsers({ q, role, page } = {}) {
  await connectDB();
  const match = {};
  if (USER_ROLES.includes(role)) match.role = role;
  const search = (q ?? "").trim().slice(0, 60);
  if (search) {
    const rx = new RegExp(escapeRegex(search), "i");
    match.$or = [{ name: rx }, { email: rx }, { phone: rx }, { whatsapp: rx }, { city: rx }, { storeName: rx }];
  }
  const p = pageNum(page);
  const [items, total] = await Promise.all([
    User.find(match)
      .select("name email phone city role storeName isActive createdAt")
      .sort({ createdAt: -1 })
      .skip((p - 1) * ADMIN_PAGE_SIZE)
      .limit(ADMIN_PAGE_SIZE)
      .lean(),
    User.countDocuments(match),
  ]);
  return { items: serialize(items), total, page: p, pages: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)) };
}

/**
 * Load a buyer/seller account an admin may act on. Admin accounts (including
 * your own) are never blocked or deleted from here, so nobody locks the team out.
 * @param {string} userId
 * @param {string} adminId  the admin doing it
 */
async function targetUser(userId, adminId) {
  assertId(userId, "User");
  if (String(userId) === String(adminId)) throw new AdminError("You can't do that to your own account.");
  await connectDB();
  const user = await User.findById(userId).select("role name sellerVerification").lean();
  if (!user) throw new AdminError("User not found.");
  if (user.role === "ADMIN") throw new AdminError("Admin accounts can't be blocked or deleted here.");
  return user;
}

/**
 * Block or unblock a buyer or seller. Blocking signs them out everywhere at
 * once (sessionVersion bump) and stops them logging in; a blocked seller's
 * products are hidden too. Unblocking lets them log in again (a seller turns
 * their products back on themselves).
 * @param {{ userId: string, blocked: boolean, adminId: string }} input
 */
export async function setUserBlocked({ userId, blocked, adminId }) {
  const user = await targetUser(userId, adminId);
  const update = blocked ? { $set: { isActive: false }, $inc: { sessionVersion: 1 } } : { $set: { isActive: true } };
  await User.updateOne({ _id: userId }, update);
  if (blocked && user.role === "SELLER") await Product.updateMany({ seller: userId }, { $set: { active: false } });
}

/**
 * Permanently delete a buyer or seller who has no business history.
 * Accounts with orders, payments, memberships or payouts are refused (block
 * them instead) so records and accounts stay correct. Their personal leftovers
 * go with them: saved products, requests, notifications, support chat, a
 * seller's own (never ordered) products and photos, and ID-check photos.
 * @param {{ userId: string, adminId: string }} input
 */
export async function deleteUser({ userId, adminId }) {
  const user = await targetUser(userId, adminId);
  const [orders, payments, memberships, payouts] = await Promise.all([
    Order.exists({ $or: [{ buyer: userId }, { seller: userId }] }),
    Payment.exists({ user: userId }),
    Membership.exists({ user: userId }),
    SellerPayout.exists({ seller: userId }),
  ]);
  if (orders || payments || memberships || payouts) {
    throw new AdminError("This account has orders, payments or a membership, so it can't be deleted. Block it instead.");
  }

  const products = await Product.find({ seller: userId }).select("images").lean();
  const productIds = products.map((p) => p._id);
  const conversation = await Conversation.findOne({ buyer: userId }).select("_id").lean();
  await Promise.all([
    Product.deleteMany({ seller: userId }),
    // Other buyers' bookmarks of those products, and request links to them.
    productIds.length ? SavedProduct.deleteMany({ product: { $in: productIds } }) : null,
    productIds.length ? ProductRequest.updateMany({ product: { $in: productIds } }, { $unset: { product: 1 } }) : null,
    SavedProduct.deleteMany({ buyer: userId }),
    ProductRequest.deleteMany({ buyer: userId }),
    ServiceRequest.deleteMany({ buyer: userId }),
    Notification.deleteMany({ user: userId }),
    conversation ? ChatMessage.deleteMany({ conversation: conversation._id }) : null,
    conversation ? Conversation.deleteOne({ _id: conversation._id }) : null,
  ]);
  await User.deleteOne({ _id: userId });

  // Files last: the records are gone, so nothing points at them any more.
  const v = user.sellerVerification ?? {};
  const files = [
    ...products.flatMap((p) => p.images ?? []),
    v.idFront, v.idBack, v.cnicFront, v.cnicBack, v.selfie,
  ].filter(Boolean);
  await Promise.all(files.map((f) => deleteStoredFile(f)));
}
