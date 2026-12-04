import "server-only";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Category, Order, Product } from "@/lib/models";
import { serialize } from "@/lib/serialize";
import { startOfMonthPKT } from "@/lib/admin/common";

/**
 * Data for SELLER accounts: people who list their own products on Flip Baz
 * and ship the orders buyers place for them. Every function takes the
 * seller's id and only ever touches that seller's products and orders.
 *
 * (The member dashboard's data lives in lib/buyer.js.)
 */

/** Orders a seller has to act on: payment approved, not shipped yet. */
export const SELLER_TO_SHIP = Object.freeze(["CONFIRMED", "IN_PRODUCTION", "QC_PASSED"]);

/**
 * Statuses a seller sees. Orders still waiting for the buyer's payment to be
 * approved are not theirs to act on yet, so they're left out.
 */
const VISIBLE = { status: { $ne: "PENDING_PAYMENT" } };

/** Tabs on the seller's Orders page. */
export const SELLER_ORDER_TABS = Object.freeze([
  { id: "ship", label: "To ship", statuses: SELLER_TO_SHIP },
  { id: "shipped", label: "Shipped", statuses: ["SHIPPED"] },
  { id: "delivered", label: "Delivered", statuses: ["DELIVERED"] },
  { id: "cancelled", label: "Cancelled", statuses: ["CANCELLED"] },
  { id: "all", label: "All", statuses: null },
]);

const oid = (id) => new mongoose.Types.ObjectId(String(id));

/**
 * Seller Home: product counts, orders to ship and this month's sales.
 * Sales = what buyers paid for the items (subtotal), on confirmed orders.
 * @param {string} sellerId
 */
export async function getSellerHome(sellerId) {
  await connectDB();
  const sid = oid(sellerId);
  const since = startOfMonthPKT();
  const [products, active, statusAgg, monthAgg, recent] = await Promise.all([
    Product.countDocuments({ seller: sid }),
    Product.countDocuments({ seller: sid, active: true }),
    Order.aggregate([{ $match: { seller: sid, ...VISIBLE } }, { $group: { _id: "$status", n: { $sum: 1 } } }]),
    Order.aggregate([
      { $match: { seller: sid, status: { $nin: ["PENDING_PAYMENT", "CANCELLED"] }, createdAt: { $gte: since } } },
      { $group: { _id: null, sales: { $sum: "$subtotal" }, orders: { $sum: 1 } } },
    ]),
    Order.find({ seller: sid, ...VISIBLE })
      .sort({ createdAt: -1 })
      .limit(6)
      .select("orderNumber items.title items.qty items.image customerName city country status subtotal createdAt")
      .lean(),
  ]);
  const by = Object.fromEntries(statusAgg.map((s) => [s._id, s.n]));
  return {
    products,
    activeProducts: active,
    toShip: SELLER_TO_SHIP.reduce((n, s) => n + (by[s] ?? 0), 0),
    shipped: by.SHIPPED ?? 0,
    delivered: by.DELIVERED ?? 0,
    monthSales: monthAgg[0]?.sales ?? 0,
    monthOrders: monthAgg[0]?.orders ?? 0,
    recent: serialize(recent),
  };
}

/**
 * The seller's own products, newest first (active and hidden).
 * @param {string} sellerId
 */
export async function listSellerProducts(sellerId) {
  await connectDB();
  const items = await Product.find({ seller: oid(sellerId) })
    .sort({ createdAt: -1 })
    .limit(200)
    .populate("category", "name")
    .select("title slug sku images costPrice suggestedRetailPrice active category updatedAt")
    .lean();
  return serialize(items);
}

/**
 * One of the seller's products, or null when it isn't theirs.
 * @param {string} sellerId
 * @param {string} id
 */
export async function getSellerProduct(sellerId, id) {
  if (!mongoose.isValidObjectId(id)) return null;
  await connectDB();
  return serialize(await Product.findOne({ _id: id, seller: oid(sellerId) }).lean());
}

/** Categories for the product form. */
export async function listCategoriesForForm() {
  await connectDB();
  return serialize(await Category.find().sort({ sortOrder: 1, name: 1 }).select("name").lean());
}

/**
 * Orders for the seller's products, by tab.
 * @param {string} sellerId
 * @param {{ tab?: string }} [opts]
 */
export async function listSellerOrders(sellerId, { tab } = {}) {
  await connectDB();
  const sid = oid(sellerId);
  const current = SELLER_ORDER_TABS.find((t) => t.id === tab) ?? SELLER_ORDER_TABS[0];
  const where = { seller: sid, ...VISIBLE };
  if (current.statuses) where.status = { $in: current.statuses };
  const [items, agg] = await Promise.all([
    Order.find(where)
      .sort({ createdAt: -1 })
      .limit(100)
      .select("orderNumber items.title items.qty items.image customerName city country status subtotal courier trackingNumber createdAt")
      .lean(),
    Order.aggregate([{ $match: { seller: sid, ...VISIBLE } }, { $group: { _id: "$status", n: { $sum: 1 } } }]),
  ]);
  const by = Object.fromEntries(agg.map((s) => [s._id, s.n]));
  const counts = Object.fromEntries(
    SELLER_ORDER_TABS.map((t) => [t.id, t.statuses ? t.statuses.reduce((n, s) => n + (by[s] ?? 0), 0) : agg.reduce((n, s) => n + s.n, 0)])
  );
  return { tab: current.id, items: serialize(items), counts };
}

/**
 * One order for the seller: items, the end customer's delivery details and
 * the timeline. The buyer's payment details and contact are left out; the
 * seller ships to the customer, and Flip Baz handles the buyer.
 * @param {string} sellerId
 * @param {string} id
 */
export async function getSellerOrder(sellerId, id) {
  if (!mongoose.isValidObjectId(id)) return null;
  await connectDB();
  const order = await Order.findOne({ _id: id, seller: oid(sellerId), ...VISIBLE })
    .select("-buyer -payment -salePrice -marketplaceFees -marketplaceOrderRef -__v")
    .populate("statusHistory.changedBy", "role")
    .lean();
  if (!order) return null;
  // Only say *who* changed a status by role, never names or ids of other accounts.
  order.statusHistory = (order.statusHistory ?? []).map((h) => ({
    status: h.status,
    note: h.note,
    at: h.at,
    by: h.changedBy?.role === "SELLER" ? "You" : h.changedBy?.role === "ADMIN" ? "Flip Baz" : "Buyer",
  }));
  return serialize(order);
}
