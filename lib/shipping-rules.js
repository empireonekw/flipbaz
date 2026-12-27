import "server-only";
import { connectDB } from "@/lib/db";
import { Category, Product, User } from "@/lib/models";
import { serialize } from "@/lib/serialize";

/** Shipping settings kept in the database: sellers' shops, and the overview for admins. */

/**
 * A SELLER's shipping setting for their whole shop, or null when they never set it.
 * @param {string} sellerId
 */
export async function getShopShipping(sellerId) {
  await connectDB();
  const u = await User.findOne({ _id: sellerId, role: "SELLER" }).select("shopShipping").lean();
  return u?.shopShipping ? serialize(u.shopShipping) : null;
}

/**
 * Shop settings of several sellers at once.
 * @param {unknown[]} sellerIds
 * @returns {Promise<Map<string, import("@/lib/models/shippingRule").ShippingRule>>} seller id → setting
 */
export async function shopShippingFor(sellerIds) {
  const ids = [...new Set(sellerIds.filter(Boolean).map(String))];
  if (!ids.length) return new Map();
  const users = await User.find({ _id: { $in: ids }, shopShipping: { $exists: true } }).select("shopShipping").lean();
  return new Map(users.map((u) => [String(u._id), u.shopShipping]));
}

/**
 * Save a SELLER's shop setting.
 * @param {string} sellerId
 * @param {import("@/lib/models/shippingRule").ShippingRule} rule  validated
 * @returns {Promise<boolean>} false when there is no such seller
 */
export async function saveShopShipping(sellerId, rule) {
  await connectDB();
  const res = await User.updateOne({ _id: sellerId, role: "SELLER" }, { $set: { shopShipping: rule } });
  return res.matchedCount === 1;
}

/**
 * Products with a setting of their own (they don't follow the shop or category).
 * @param {string} [sellerId]  only this seller's
 */
export async function productsWithOwnShipping(sellerId) {
  await connectDB();
  const where = { shipping: { $exists: true }, ...(sellerId ? { seller: sellerId } : {}) };
  const [items, total] = await Promise.all([Product.find(where).sort({ updatedAt: -1 }).limit(20).select("title shipping").lean(), Product.countDocuments(where)]);
  return { items: serialize(items), total };
}

/** Everything that differs from the normal prices, for Admin → Shipping. */
export async function listShippingRules() {
  await connectDB();
  const [categories, shops, products] = await Promise.all([
    Category.find({ $or: [{ "shipsTo.0": { $exists: true } }, { shipsFrom: { $nin: [null, ""] } }, { shippingFee: { $ne: null } }] })
      .sort({ name: 1 })
      .select("name shipsTo shipsFrom shippingFee")
      .lean(),
    User.find({ role: "SELLER", shopShipping: { $exists: true } }).sort({ storeName: 1 }).limit(200).select("name storeName shopShipping").lean(),
    productsWithOwnShipping(),
  ]);
  return { categories: serialize(categories), shops: serialize(shops), products };
}
