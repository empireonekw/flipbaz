import "server-only";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models";
import { serialize } from "@/lib/serialize";
import { ADMIN_PAGE_SIZE, escapeRegex, pageNum } from "./common";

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
