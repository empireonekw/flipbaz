import "server-only";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Category, LIVE_PRODUCT, Order, Product } from "@/lib/models";
import { serialize } from "@/lib/serialize";
import { CATEGORY_SHIPPING_FIELDS } from "@/lib/shipping";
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

/** Paid orders the seller hasn't confirmed or declined yet. */
const TO_CONFIRM = { status: "CONFIRMED", sellerConfirmedAt: { $exists: false } };
/** Confirmed by the seller, not shipped yet. */
const TO_SHIP = { $or: [{ status: "CONFIRMED", sellerConfirmedAt: { $exists: true } }, { status: { $in: ["IN_PRODUCTION", "QC_PASSED"] } }] };

/** Tabs on the seller's Orders page (`where` narrows the seller's visible orders). */
export const SELLER_ORDER_TABS = Object.freeze([
  { id: "confirm", label: "To confirm", where: TO_CONFIRM },
  { id: "ship", label: "To ship", where: TO_SHIP },
  { id: "shipped", label: "Shipped", where: { status: "SHIPPED" } },
  { id: "delivered", label: "Delivered", where: { status: "DELIVERED" } },
  { id: "cancelled", label: "Cancelled", where: { status: "CANCELLED" } },
  { id: "all", label: "All", where: null },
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
  const [products, active, inReview, toConfirm, statusAgg, monthAgg, recent] = await Promise.all([
    Product.countDocuments({ seller: sid }),
    Product.countDocuments({ seller: sid, ...LIVE_PRODUCT }),
    Product.countDocuments({ seller: sid, reviewStatus: "PENDING" }),
    Order.countDocuments({ seller: sid, ...TO_CONFIRM }),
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
    inReview,
    toConfirm,
    toShip: SELLER_TO_SHIP.reduce((n, s) => n + (by[s] ?? 0), 0) - toConfirm,
    shipped: by.SHIPPED ?? 0,
    delivered: by.DELIVERED ?? 0,
    monthSales: monthAgg[0]?.sales ?? 0,
    monthOrders: monthAgg[0]?.orders ?? 0,
    recent: serialize(recent),
  };
}

/** Products per page on My products. */
const SELLER_PRODUCTS_PAGE = 24;

/** Tabs on My products → what they match (same states as productState in app/seller/(app)/ui.js). */
const PRODUCT_TABS = {
  all: {},
  live: { active: true, reviewStatus: { $nin: ["PENDING", "REJECTED"] } },
  hidden: { active: false, reviewStatus: { $nin: ["PENDING", "REJECTED"] } },
  review: { reviewStatus: "PENDING" },
  changes: { reviewStatus: "REJECTED" },
};

/**
 * One page of the seller's own products, newest first (active and hidden).
 * @param {string} sellerId
 * @param {{ tab?: string, q?: string, page?: string|number }} [opts]  q searches title and SKU
 * @returns {Promise<{ items: Object[], total: number, page: number, pages: number, tab: string, counts: Record<string, number> }>}
 *   counts: products per tab, ignoring the search
 */
export async function listSellerProducts(sellerId, { tab, q, page } = {}) {
  await connectDB();
  const mine = { seller: oid(sellerId) };
  const key = Object.hasOwn(PRODUCT_TABS, String(tab)) ? String(tab) : "all";
  const where = { ...mine, ...PRODUCT_TABS[key] };
  const search = String(q ?? "").trim().slice(0, 60);
  if (search) {
    const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    where.$or = [{ title: rx }, { sku: rx }];
  }
  const keys = Object.keys(PRODUCT_TABS);
  const [total, ...n] = await Promise.all([Product.countDocuments(where), ...keys.map((k) => Product.countDocuments({ ...mine, ...PRODUCT_TABS[k] }))]);
  const pages = Math.ceil(total / SELLER_PRODUCTS_PAGE);
  const current = Math.min(Math.max(1, Math.floor(Number(page)) || 1), Math.max(1, pages));
  const items = await Product.find(where)
    .sort({ createdAt: -1, _id: -1 })
    .skip((current - 1) * SELLER_PRODUCTS_PAGE)
    .limit(SELLER_PRODUCTS_PAGE)
    .populate("category", "name")
    .select("title slug sku images costPrice suggestedRetailPrice active category updatedAt reviewStatus reviewNote")
    .lean();
  return { items: serialize(items), total, page: current, pages, tab: key, counts: Object.fromEntries(keys.map((k, i) => [k, n[i]])) };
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

/** Categories for the product form, with their shipping settings. */
export async function listCategoriesForForm() {
  await connectDB();
  return serialize(await Category.find().sort({ sortOrder: 1, name: 1 }).select(`name ${CATEGORY_SHIPPING_FIELDS}`).lean());
}

/**
 * Orders for the seller's products, by tab.
 * @param {string} sellerId
 * @param {{ tab?: string }} [opts]
 */
export async function listSellerOrders(sellerId, { tab } = {}) {
  await connectDB();
  const sid = oid(sellerId);
  const base = { seller: sid, ...VISIBLE };
  // Open on "To confirm" when something is waiting, otherwise "To ship".
  const waiting = tab ? 0 : await Order.countDocuments({ ...base, ...TO_CONFIRM });
  const current = SELLER_ORDER_TABS.find((t) => t.id === tab) ?? SELLER_ORDER_TABS[waiting ? 0 : 1];
  const where = current.where ? { $and: [base, current.where] } : base;
  const [items, ...tabCounts] = await Promise.all([
    Order.find(where)
      .sort({ createdAt: -1 })
      .limit(100)
      .select("orderNumber items.title items.qty items.image customerName city country status subtotal courier trackingNumber createdAt sellerConfirmedAt")
      .lean(),
    ...SELLER_ORDER_TABS.map((t) => Order.countDocuments(t.where ? { $and: [base, t.where] } : base)),
  ]);
  const counts = Object.fromEntries(SELLER_ORDER_TABS.map((t, i) => [t.id, tabCounts[i]]));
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
    by: h.changedBy?.role === "SELLER" ? "You" : h.changedBy?.role === "BUYER" ? "Buyer" : "Flip Baz",
  }));
  return serialize(order);
}
