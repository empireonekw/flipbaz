import "server-only";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Order, Payment, User } from "@/lib/models";
import { ORDER_STATUSES } from "@/lib/models/constants";
import { serialize } from "@/lib/serialize";
import { ADMIN_PAGE_SIZE, AdminError, assertId, escapeRegex, pageNum } from "./common";
import { notify } from "@/lib/notifications";
import { formatPKR } from "@/lib/format";
import { payoutDate } from "@/lib/marketplace";
import { ORDER_STATUS_LABELS } from "@/lib/models/constants";

/** What the buyer should do next, per status (shown in their Updates feed). */
const BUYER_NEXT = {
  CONFIRMED: "Your payment is approved and the order is placed. Production starts shortly.",
  IN_PRODUCTION: "It's being prepared now.",
  QC_PASSED: "Watch the quality-check video and approve it, or ask for a remake.",
  SHIPPED: "Share the tracking number with your customer.",
  DELIVERED: "Delivered to your customer.",
  CANCELLED: "This order was cancelled.",
};

/** The normal fulfilment path. */
const FLOW = ["PENDING_PAYMENT", "CONFIRMED", "IN_PRODUCTION", "QC_PASSED", "SHIPPED", "DELIVERED"];

/** Couriers offered as suggestions in the admin form (free text is allowed). */
export const COURIERS = ["TCS", "Leopards", "M&P", "PostEx", "Trax", "Call Courier", "BlueEx", "Pakistan Post"];

/**
 * Statuses an admin may move an order to from `status`, one step at a time:
 * payment approved → placed → in production → (QC video, lib/qc.js) quality
 * check → shipped → delivered, or CANCELLED before it ships. Quality check is
 * reached only by uploading the QC video, never picked by hand. Delivered and
 * cancelled orders are final.
 * @param {string} status
 * @returns {string[]}
 */
export function allowedNextStatuses(status) {
  if (status === "DELIVERED" || status === "CANCELLED") return [];
  const i = FLOW.indexOf(status);
  const next = FLOW[i + 1];
  const forward = next && next !== "QC_PASSED" ? [next] : [];
  const canCancel = i < FLOW.indexOf("SHIPPED");
  return canCancel ? [...forward, "CANCELLED"] : forward;
}

/**
 * A SELLER confirms a paid order (they will fulfil it) or declines it with a
 * reason. Declining cancels the order and flags a refund for the buyer.
 * @param {{ orderId: string, sellerId: string, accept: boolean, reason?: string }} input
 * @throws {AdminError}
 */
export async function sellerRespondToOrder({ orderId, sellerId, accept, reason = "" }) {
  assertId(orderId, "Order");
  await connectDB();
  const order = await Order.findById(orderId);
  if (!order || String(order.seller) !== String(sellerId)) throw new AdminError("Order not found.");
  if (order.status !== "CONFIRMED" || order.sellerConfirmedAt) throw new AdminError("This order has already been answered.");
  const now = new Date();
  if (accept) {
    order.sellerConfirmedAt = now;
    order.statusHistory.push({ status: "CONFIRMED", note: "Confirmed by the seller", changedBy: sellerId, at: now });
    await order.save();
    await notify(String(order.buyer), {
      type: "ORDER_STATUS",
      title: "Order confirmed by the seller",
      body: `${order.orderNumber}: the seller confirmed it and is preparing it now.`,
      href: `/dashboard/orders/${order._id}`,
    });
    return;
  }
  const why = reason.trim().slice(0, 500);
  if (why.length < 5) throw new AdminError("Tell us why you can't fulfil it (e.g. out of stock).");
  order.status = "CANCELLED";
  order.declineReason = why;
  order.refundDue = true;
  order.payoutAvailableAt = undefined;
  order.statusHistory.push({ status: "CANCELLED", note: `Declined by the seller: ${why}`, changedBy: sellerId, at: now });
  await order.save();
  await notify(String(order.buyer), {
    type: "ORDER_STATUS",
    title: "Order cancelled by the seller",
    body: `${order.orderNumber}: the seller can't fulfil it (${why}). Flip Baz will refund your ${formatPKR(order.total)}.`,
    href: `/dashboard/orders/${order._id}`,
  });
}

/**
 * Admin records that a cancelled order's buyer has been refunded.
 * @param {{ orderId: string, note?: string, adminId: string }} input
 * @throws {AdminError}
 */
export async function markOrderRefunded({ orderId, note = "", adminId }) {
  assertId(orderId, "Order");
  await connectDB();
  const order = await Order.findById(orderId);
  if (!order) throw new AdminError("Order not found.");
  if (!order.refundDue || order.refundedAt) throw new AdminError("No refund is due on this order.");
  order.refundedAt = new Date();
  order.refundNote = note.trim().slice(0, 300) || undefined;
  order.refundDue = false;
  order.statusHistory.push({ status: order.status, note: `Refund sent to the buyer${order.refundNote ? `: ${order.refundNote}` : ""}`, changedBy: adminId, at: order.refundedAt });
  await order.save();
  await notify(String(order.buyer), {
    type: "ORDER_STATUS",
    title: "Refund sent",
    body: `${order.orderNumber}: we refunded ${formatPKR(order.total)}.${order.refundNote ? ` ${order.refundNote}` : ""}`,
    href: `/dashboard/orders/${order._id}`,
  });
}

/**
 * Statuses a SELLER may move their own order to: forward only, once the
 * payment is approved (CONFIRMED). Cancelling and refunds stay with admins.
 * @param {string} status
 * @returns {string[]}
 */
export function sellerNextStatuses(status, confirmed = true, qcApproved = false) {
  if (status === "PENDING_PAYMENT") return [];
  // A paid order must be confirmed (or declined) by the seller before work starts.
  if (status === "CONFIRMED" && !confirmed) return [];
  // Ship only once the buyer has approved the quality-check video.
  if (status === "QC_PASSED" && !qcApproved) return [];
  return allowedNextStatuses(status).filter((s) => s !== "CANCELLED");
}

/**
 * Paginated order list for admins.
 * @param {{ status?: string, q?: string, page?: number }} filters
 */
export async function listOrders({ status, q, page } = {}) {
  await connectDB();
  const where = {};
  if (ORDER_STATUSES.includes(status)) where.status = status;
  const search = (q ?? "").trim().slice(0, 60);
  if (search) {
    const rx = new RegExp(escapeRegex(search), "i");
    const buyers = await User.find({ $or: [{ name: rx }, { email: rx }] }).select("_id").limit(50).lean();
    where.$or = [
      { orderNumber: rx },
      { customerName: rx },
      { customerPhone: rx },
      { trackingNumber: rx },
      { city: rx },
      { country: rx },
      { "items.title": rx },
      { buyer: { $in: buyers.map((s) => s._id) } },
    ];
  }
  const p = pageNum(page);
  const [items, total, countsAgg] = await Promise.all([
    Order.find(where)
      .sort({ createdAt: -1 })
      .skip((p - 1) * ADMIN_PAGE_SIZE)
      .limit(ADMIN_PAGE_SIZE)
      .populate("buyer", "name email storeName")
      .populate("seller", "storeName name")
      .populate("payment", "status")
      .select("orderNumber buyer seller customerName city country total status courier trackingNumber createdAt items.title items.qty items.image payment refundDue sellerConfirmedAt qc.status")
      .lean(),
    Order.countDocuments(where),
    Order.aggregate([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
  ]);
  const counts = Object.fromEntries(countsAgg.map((c) => [c._id, c.n]));
  counts.ALL = countsAgg.reduce((s, c) => s + c.n, 0);
  return { items: serialize(items), total, page: p, pages: Math.ceil(total / ADMIN_PAGE_SIZE), counts };
}

/**
 * One order with buyer, payment and who changed each status.
 * @param {string} id
 */
export async function getOrder(id) {
  await connectDB();
  if (!mongoose.isValidObjectId(id)) return null;
  const order = await Order.findById(id)
    .populate("buyer", "name email phone whatsapp city")
    .populate("seller", "storeName name email phone whatsapp city")
    .populate("statusHistory.changedBy", "name role")
    .lean();
  if (!order) return null;
  const payments = await Payment.find({ order: order._id }).sort({ createdAt: -1 }).lean();
  return serialize({ order, payments });
}

/**
 * Change an order's status and/or courier details. Every status change is
 * appended to statusHistory with the admin and an optional note.
 *
 * @param {Object} input
 * @param {string} input.orderId
 * @param {string} input.status       new status (or the current one to only edit courier/tracking)
 * @param {string} [input.note]
 * @param {string} [input.courier]
 * @param {string} [input.trackingNumber]
 * @param {string} [input.adminId]
 * @param {string} [input.sellerId]   set when a SELLER updates their own order (not an admin)
 * @throws {AdminError}
 */
export async function updateOrder({ orderId, status, note, courier, trackingNumber, adminId, sellerId }) {
  assertId(orderId, "Order");
  await connectDB();
  const order = await Order.findById(orderId);
  if (!order) throw new AdminError("Order not found.");
  if (sellerId && String(order.seller) !== String(sellerId)) throw new AdminError("Order not found.");
  const by = sellerId ?? adminId;

  const changing = status !== order.status;
  if (sellerId && order.status === "CONFIRMED" && !order.sellerConfirmedAt) {
    throw new AdminError("Confirm the order first (or decline it if you can't fulfil it).");
  }
  const qcApproved = order.qc?.status === "APPROVED";
  const allowed = sellerId ? sellerNextStatuses(order.status, true, qcApproved) : allowedNextStatuses(order.status);
  if (changing && status === "QC_PASSED") throw new AdminError("Upload the quality-check video to send it for the buyer's approval.");
  if (changing && sellerId && order.status === "QC_PASSED" && !qcApproved) throw new AdminError("Wait for the buyer to approve the quality-check video before shipping.");
  if (changing && !allowed.includes(status)) {
    throw new AdminError(`An order that is ${order.status.replace("_", " ").toLowerCase()} can't move to ${status.replace("_", " ").toLowerCase()}.`);
  }
  // Admins can ship without the buyer's QC approval (e.g. the buyer doesn't answer), with a reason.
  if (changing && status === "SHIPPED" && order.qc?.status && !qcApproved && !note) {
    throw new AdminError("The buyer hasn't approved the quality-check video. Add a note to ship anyway.");
  }
  if (changing && status === "CONFIRMED" && order.status === "PENDING_PAYMENT" && !note) {
    throw new AdminError("Confirming without an approved payment needs a note (e.g. how it was paid).");
  }

  const nextCourier = courier || order.courier;
  const nextTracking = trackingNumber || order.trackingNumber;
  if ((status === "SHIPPED" || status === "DELIVERED") && (!nextCourier || !nextTracking)) {
    throw new AdminError("Add the courier and tracking number before marking it shipped.");
  }

  order.courier = nextCourier || undefined;
  order.trackingNumber = nextTracking || undefined;
  if (changing) {
    order.status = status;
    order.statusHistory.push({ status, note: note || undefined, changedBy: by, at: new Date() });
    // A seller's order: its earning becomes payable after the hold period.
    if (status === "DELIVERED" && order.seller && !order.payoutAvailableAt) order.payoutAvailableAt = payoutDate(new Date());
    // Cancelled after the buyer paid: the buyer is owed a refund.
    if (status === "CANCELLED" && order.statusHistory.some((h) => h.status === "CONFIRMED")) order.refundDue = true;
    await order.save();
    const tracking = status === "SHIPPED" && order.trackingNumber ? ` ${order.courier} ${order.trackingNumber}.` : "";
    await notify(String(order.buyer), {
      type: "ORDER_STATUS",
      title: `Order ${ORDER_STATUS_LABELS[status].toLowerCase()}`,
      body: `${order.orderNumber}: ${BUYER_NEXT[status] ?? ""}${tracking}${note ? ` Note: ${note}` : ""}`,
      href: `/dashboard/orders/${order._id}`,
    });
    return;
  } else if (note) {
    // Same status, but a note worth keeping (e.g. "Courier changed").
    order.statusHistory.push({ status, note, changedBy: by, at: new Date() });
  }
  await order.save();
}
