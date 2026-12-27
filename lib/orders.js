import "server-only";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { LIVE_PRODUCT, Order, Payment, Product, generateOrderNumber } from "@/lib/models";
import { computeOrderTotals } from "@/lib/pricing";
import { CATEGORY_SHIPPING_FIELDS, commonCountries, countriesFor, orderShippingFee, sameOrigin, shippingOf, shipsOnlyTo } from "@/lib/shipping";
import { getShippingFees } from "@/lib/settings";
import { shopShippingFor } from "@/lib/shipping-rules";
import { serialize } from "@/lib/serialize";
import { PaymentError, assertUnusedTransaction, submitOrderPayment } from "@/lib/payments";

/**
 * Buyer-side order logic. Every function takes the buyer's id and only
 * ever touches that buyer's orders.
 *
 * Prices are NEVER taken from the browser: each line is rebuilt from the
 * product in the database (current costPrice), and options are checked
 * against the product's sizes/colours.
 */

/** Error whose message is safe to show the buyer. */
export class OrderError extends Error {}

/** Statuses a buyer may cancel from (before any money is approved). */
const BUYER_CANCELLABLE = ["PENDING_PAYMENT"];

/**
 * Turn requested lines into priced order items.
 * @param {{ productId: string, qty: number, size?: string, color?: string }[]} lines
 * @param {string} country  where the order goes; some products ship only to certain countries
 * @returns {Promise<{ items: Object[], seller: import("mongoose").Types.ObjectId|null, shippingFee: number }>}
 * @throws {OrderError}
 */
async function buildItems(lines, country) {
  const ids = [...new Set(lines.map((l) => l.productId))];
  if (!ids.every((id) => mongoose.isValidObjectId(id))) throw new OrderError("One of the products is invalid.");
  const products = await Product.find({ _id: { $in: ids }, ...LIVE_PRODUCT })
    .select("title sku images costPrice sizes colors seller category shipping")
    .populate("category", CATEGORY_SHIPPING_FIELDS)
    .lean();
  const byId = new Map(products.map((p) => [String(p._id), p]));

  // One order = one shipper: Flip Baz, or a single SELLER who ships their own products.
  const shippers = new Set(products.map((p) => (p.seller ? String(p.seller) : "flipbaz")));
  if (shippers.size > 1) {
    throw new OrderError("These products ship from different sellers. Please place a separate order for each seller.");
  }
  const seller = products[0]?.seller ?? null;

  const [shops, fees] = await Promise.all([shopShippingFor([seller]), getShippingFees()]);
  const rules = new Map(products.map((p) => [String(p._id), shippingOf(p, shops.get(String(p.seller)))]));
  const allRules = [...rules.values()];
  if (!sameOrigin(allRules)) {
    throw new OrderError("These products are sent from different places. Please place a separate order for each.");
  }
  if (products.length > 1 && !commonCountries(allRules).length) {
    throw new OrderError("These products don't ship to the same country. Please place separate orders.");
  }

  const items = lines.map((line, i) => {
    const p = byId.get(line.productId);
    if (!p) throw new OrderError(`Item ${i + 1} is no longer available. Please remove it.`);
    const rule = rules.get(String(p._id));
    if (!countriesFor(rule).includes(country)) {
      throw new OrderError(`"${p.title}" ships only to ${shipsOnlyTo(rule)}. Change the country or remove it.`);
    }
    if (p.sizes?.length && !p.sizes.includes(line.size)) {
      throw new OrderError(`Choose a valid size for "${p.title}".`);
    }
    if (p.colors?.length && !p.colors.includes(line.color)) {
      throw new OrderError(`Choose a valid colour for "${p.title}".`);
    }
    return {
      product: p._id,
      title: p.title,
      sku: p.sku,
      image: p.images?.[0],
      qty: line.qty,
      variant: { size: p.sizes?.length ? line.size : undefined, color: p.colors?.length ? line.color : undefined },
      unitPrice: p.costPrice,
    };
  });
  return { items, seller, shippingFee: orderShippingFee(allRules, country, fees) };
}

/**
 * Create an order for an end customer and submit its payment proof in one go.
 * If saving the payment fails, the order is removed again so the buyer never
 * ends up with a half-created order.
 *
 * @param {Object} input
 * @param {string} input.buyerId
 * @param {{ productId: string, qty: number, size?: string, color?: string }[]} input.lines
 * @param {{ customerName: string, customerPhone: string, country: string, address: string, city: string, postalCode?: string, marketplace: string, marketplaceOrderRef?: string, notes?: string }} input.customer
 * @param {{ method: string, transactionId: string, screenshot: File }} input.payment
 * @returns {Promise<{ orderId: string, orderNumber: string }>}
 * @throws {OrderError|PaymentError}
 */
export async function createOrderWithPayment({ buyerId, lines, customer, payment }) {
  await connectDB();
  const { items, seller, shippingFee } = await buildItems(lines, customer.country);
  // Check the receipt before creating anything, so a duplicate doesn't leave an empty order.
  await assertUnusedTransaction(payment.method, payment.transactionId);

  // Shipping is priced server-side (the products' own price or the destination zone), never taken from the form.
  const totals = computeOrderTotals(items, shippingFee);
  let order;
  for (let attempt = 0; attempt < 5 && !order; attempt++) {
    try {
      order = await Order.create({
        orderNumber: generateOrderNumber(),
        buyer: buyerId,
        seller,
        items,
        ...customer,
        ...totals,
        status: "PENDING_PAYMENT",
        statusHistory: [{ status: "PENDING_PAYMENT", note: "Order sent with payment proof", changedBy: buyerId }],
      });
    } catch (err) {
      if (err?.code !== 11000 || !err?.keyPattern?.orderNumber) throw err; // retry only on a number clash
    }
  }
  if (!order) throw new OrderError("Couldn't create the order. Please try again.");

  try {
    await submitOrderPayment({ userId: buyerId, orderId: String(order._id), ...payment });
  } catch (err) {
    await Order.deleteOne({ _id: order._id });
    throw err;
  }
  return { orderId: String(order._id), orderNumber: order.orderNumber };
}

/**
 * Payment state shown next to an order.
 * @param {{ status: string }} order
 * @param {{ status: string } | null | undefined} payment
 * @returns {"PAID"|"UNPAID"|"IN_REVIEW"|"REJECTED"}
 */
export function paymentState(order, payment) {
  if (order.status === "CANCELLED") return payment?.status === "APPROVED" ? "PAID" : "UNPAID";
  if (!payment) return "UNPAID";
  if (payment.status === "APPROVED") return "PAID";
  if (payment.status === "PENDING") return "IN_REVIEW";
  return "REJECTED";
}

/**
 * Tabs on the buyer's Orders page. "action" = QC video to approve, or awaiting payment proof (none
 * sent yet or the last one was rejected); "review" = proof sent, we're checking.
 */
export const ORDER_TABS = Object.freeze([
  { id: "all", label: "All" },
  { id: "action", label: "Action needed" },
  { id: "review", label: "Payment review" },
  { id: "production", label: "In production" },
  { id: "shipping", label: "Shipping" },
  { id: "delivered", label: "Delivered" },
  { id: "cancelled", label: "Cancelled" },
]);

const TAB_STATUSES = {
  production: ["CONFIRMED", "IN_PRODUCTION", "QC_PASSED"],
  shipping: ["SHIPPED"],
  delivered: ["DELIVERED"],
  cancelled: ["CANCELLED"],
};

/**
 * Map an old-style `?status=` value to a tab id (links from Home, updates…).
 * @param {string} [status]
 * @returns {string|undefined}
 */
export function tabForStatus(status) {
  if (status === "PENDING_PAYMENT") return "action";
  return Object.entries(TAB_STATUSES).find(([, list]) => list.includes(status))?.[0];
}

/**
 * Paginated orders for a buyer, newest first, filtered by tab and search.
 * Each item carries `pay` (see paymentState).
 * @param {string} buyerId
 * @param {{ tab?: string, q?: string, page?: number }} [filters]
 * @returns {Promise<{ items: Object[], total: number, page: number, pages: number, counts: Record<string, number> }>}
 */
export async function listBuyerOrders(buyerId, { tab = "all", q, page = 1 } = {}) {
  await connectDB();
  const PAGE = 15;
  const sid = new mongoose.Types.ObjectId(buyerId);
  // Order payments currently waiting for our review: they split
  // PENDING_PAYMENT orders into "action needed" and "payment review".
  const inReviewIds = await Payment.find({ user: sid, purpose: "ORDER", status: "PENDING" }).distinct("_id");

  const where = { buyer: sid };
  // Needs the buyer: unpaid orders, and quality-check videos waiting for their answer.
  const QC_WAITING = { status: "QC_PASSED", "qc.status": "WAITING" };
  if (tab === "action") where.$and = [{ $or: [{ status: "PENDING_PAYMENT", payment: { $nin: inReviewIds } }, QC_WAITING] }];
  else if (tab === "review") Object.assign(where, { status: "PENDING_PAYMENT", payment: { $in: inReviewIds } });
  else if (TAB_STATUSES[tab]) where.status = { $in: TAB_STATUSES[tab] };

  const search = (q ?? "").trim().slice(0, 60);
  if (search) {
    const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    where.$or = [{ orderNumber: rx }, { customerName: rx }, { customerPhone: rx }, { city: rx }, { country: rx }, { trackingNumber: rx }, { marketplaceOrderRef: rx }, { "items.title": rx }];
  }
  const pageNum = Math.max(1, Math.floor(Number(page)) || 1);
  const [items, total, countsAgg, reviewCount, qcWaiting] = await Promise.all([
    Order.find(where)
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * PAGE)
      .limit(PAGE)
      .select("orderNumber items.title items.qty items.image customerName city country total status courier trackingNumber createdAt payment qc.status")
      .populate("payment", "status")
      .lean(),
    Order.countDocuments(where),
    Order.aggregate([{ $match: { buyer: sid } }, { $group: { _id: "$status", n: { $sum: 1 } } }]),
    Order.countDocuments({ buyer: sid, status: "PENDING_PAYMENT", payment: { $in: inReviewIds } }),
    Order.countDocuments({ buyer: sid, ...QC_WAITING }),
  ]);

  const by = Object.fromEntries(countsAgg.map((c) => [c._id, c.n]));
  const sum = (list) => list.reduce((s, st) => s + (by[st] ?? 0), 0);
  const counts = {
    all: countsAgg.reduce((s, c) => s + c.n, 0),
    action: (by.PENDING_PAYMENT ?? 0) - reviewCount + qcWaiting,
    review: reviewCount,
    ...Object.fromEntries(Object.entries(TAB_STATUSES).map(([id, list]) => [id, sum(list)])),
  };

  const shaped = items.map(({ payment, ...o }) => ({ ...o, pay: paymentState(o, payment) }));
  return { items: serialize(shaped), total, page: pageNum, pages: Math.ceil(total / PAGE), counts };
}

/**
 * One order with its latest payment, only if it belongs to the buyer.
 * @param {string} buyerId
 * @param {string} orderId
 * @returns {Promise<{ order: Object, payment: Object|null } | null>}
 */
export async function getBuyerOrder(buyerId, orderId) {
  await connectDB();
  if (!mongoose.isValidObjectId(orderId)) return null;
  const order = await Order.findOne({ _id: orderId, buyer: buyerId }).lean();
  if (!order) return null;
  const payment = order.payment
    ? await Payment.findById(order.payment).select("status method transactionId amount adminNote createdAt reviewedAt screenshotUrl").lean()
    : null;
  return serialize({ order, payment });
}

/**
 * Whether the buyer can cancel this order themselves.
 * @param {{ status: string }} order
 * @param {{ status: string } | null} payment
 */
export function canBuyerCancel(order, payment) {
  return BUYER_CANCELLABLE.includes(order.status) && (!payment || payment.status === "REJECTED");
}

/**
 * Buyer cancels an order that hasn't been paid for yet.
 * @param {string} buyerId
 * @param {string} orderId
 * @throws {OrderError}
 */
export async function cancelBuyerOrder(buyerId, orderId) {
  const found = await getBuyerOrder(buyerId, orderId);
  if (!found) throw new OrderError("Order not found.");
  if (!canBuyerCancel(found.order, found.payment)) {
    throw new OrderError("This order can't be cancelled here any more. Please contact support.");
  }
  const res = await Order.updateOne(
    { _id: orderId, buyer: buyerId, status: { $in: BUYER_CANCELLABLE } },
    {
      $set: { status: "CANCELLED" },
      $push: { statusHistory: { status: "CANCELLED", note: "Cancelled by buyer", changedBy: buyerId, at: new Date() } },
    }
  );
  if (!res.modifiedCount) throw new OrderError("This order has changed. Please refresh and try again.");
}

/**
 * Save (or clear) the buyer's own sale figures on an order. They only feed
 * the buyer's profit analytics; nothing on our side depends on them.
 * @param {string} buyerId
 * @param {string} orderId
 * @param {{ salePrice?: number, marketplaceFees?: number }} sale  validated; undefined clears
 * @throws {OrderError}
 */
export async function setOrderSale(buyerId, orderId, { salePrice, marketplaceFees }) {
  await connectDB();
  if (!mongoose.isValidObjectId(orderId)) throw new OrderError("Order not found.");
  const $set = {};
  const $unset = {};
  if (salePrice == null) $unset.salePrice = 1;
  else $set.salePrice = salePrice;
  if (marketplaceFees == null) $unset.marketplaceFees = 1;
  else $set.marketplaceFees = marketplaceFees;
  const res = await Order.updateOne({ _id: orderId, buyer: buyerId }, { ...(Object.keys($set).length ? { $set } : {}), ...(Object.keys($unset).length ? { $unset } : {}) });
  if (!res.matchedCount) throw new OrderError("Order not found.");
}

/**
 * Small numbers for the dashboard overview.
 * @param {string} buyerId
 */
export async function getBuyerOrderSummary(buyerId) {
  await connectDB();
  const buyerObjId = new mongoose.Types.ObjectId(buyerId);
  const [agg, recent] = await Promise.all([
    Order.aggregate([{ $match: { buyer: buyerObjId } }, { $group: { _id: "$status", n: { $sum: 1 } } }]),
    Order.find({ buyer: buyerObjId })
      .sort({ createdAt: -1 })
      .limit(5)
      .select("orderNumber customerName total status createdAt items.title")
      .lean(),
  ]);
  const by = Object.fromEntries(agg.map((a) => [a._id, a.n]));
  return {
    awaitingPayment: by.PENDING_PAYMENT ?? 0,
    inProgress: (by.CONFIRMED ?? 0) + (by.IN_PRODUCTION ?? 0) + (by.QC_PASSED ?? 0),
    shipped: by.SHIPPED ?? 0,
    delivered: by.DELIVERED ?? 0,
    recent: serialize(recent),
  };
}

export { PaymentError };
