import "server-only";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Order, User } from "@/lib/models";
import { notify } from "@/lib/notifications";
import { deleteStoredFile } from "@/lib/storage";

/**
 * Quality check with the buyer, between production and shipping:
 *
 *  1. The shipper (the SELLER for their orders, Flip Baz admins for ours)
 *     uploads a QC video while the order is IN_PRODUCTION. The order moves to
 *     QC_PASSED ("Quality check") with `qc.status = WAITING`.
 *  2. The buyer watches it on their order page and either approves it
 *     (`APPROVED`: it can ship) or asks for a remake with a reason (`REMAKE`:
 *     back to IN_PRODUCTION, no new payment; a new video starts step 1 again).
 *
 * Sellers can ship only after approval (lib/admin/orders.js); admins can ship
 * without it if they add a note.
 */

/** Error whose message is safe to show. */
export class QcError extends Error {}

/**
 * Who may upload the QC video for an order: its seller, or any admin.
 * @param {{ seller?: unknown }} order
 * @param {{ id: string, role: string }} user
 */
export const canUploadQc = (order, user) => user.role === "ADMIN" || (user.role === "SELLER" && order.seller && String(order.seller) === String(user.id));

/**
 * Check an order can take a QC video from this user right now (before the upload starts).
 * @param {string} orderId
 * @param {{ id: string, role: string }} user
 * @returns {Promise<void>}
 * @throws {QcError}
 */
export async function assertCanUploadQc(orderId, user) {
  if (!mongoose.isValidObjectId(orderId)) throw new QcError("Order not found.");
  await connectDB();
  const order = await Order.findById(orderId).select("seller status sellerConfirmedAt").lean();
  if (!order || !canUploadQc(order, user)) throw new QcError("Order not found.");
  if (order.status !== "IN_PRODUCTION") throw new QcError("Upload the quality-check video while the order is in production.");
}

/**
 * Attach an uploaded QC video and send it to the buyer for approval.
 * @param {{ orderId: string, url: string, user: { id: string, role: string } }} input
 * @throws {QcError}
 */
export async function attachQcVideo({ orderId, url, user }) {
  await connectDB();
  const order = await Order.findById(orderId);
  if (!order || !canUploadQc(order, user)) throw new QcError("Order not found.");
  if (order.status !== "IN_PRODUCTION") throw new QcError("Upload the quality-check video while the order is in production.");
  const old = order.qc?.video;
  const now = new Date();
  order.qc = {
    video: url,
    uploadedAt: now,
    uploadedBy: user.id,
    status: "WAITING",
    rounds: (order.qc?.rounds ?? 0) + 1,
  };
  order.status = "QC_PASSED";
  order.statusHistory.push({
    status: "QC_PASSED",
    note: order.qc.rounds > 1 ? `New quality-check video (round ${order.qc.rounds}) sent to the buyer` : "Quality-check video sent to the buyer",
    changedBy: user.id,
    at: now,
  });
  await order.save();
  if (old && old !== url) await deleteStoredFile(old);
  await notify(String(order.buyer), {
    type: "ORDER_STATUS",
    title: "Quality-check video ready",
    body: `${order.orderNumber}: watch the video and approve it, or ask for a remake.`,
    href: `/dashboard/orders/${order._id}`,
  });
}

/**
 * The buyer approves the QC video, or asks for a remake with a reason.
 * @param {{ orderId: string, buyerId: string, approve: boolean, note?: string }} input
 * @throws {QcError}
 */
export async function buyerQcDecision({ orderId, buyerId, approve, note = "" }) {
  if (!mongoose.isValidObjectId(orderId)) throw new QcError("Order not found.");
  const why = String(note).trim().slice(0, 500);
  if (!approve && why.length < 5) throw new QcError("Tell us what needs fixing, so it's made right.");
  await connectDB();
  const now = new Date();
  // Atomic: only a WAITING video on this buyer's order can be answered, once.
  const order = await Order.findOneAndUpdate(
    { _id: orderId, buyer: buyerId, status: "QC_PASSED", "qc.status": "WAITING" },
    approve
      ? {
          $set: { "qc.status": "APPROVED", "qc.decidedAt": now },
          $unset: { "qc.note": 1 },
          $push: { statusHistory: { status: "QC_PASSED", note: "Buyer approved the quality-check video", changedBy: buyerId, at: now } },
        }
      : {
          $set: { status: "IN_PRODUCTION", "qc.status": "REMAKE", "qc.decidedAt": now, "qc.note": why },
          $push: { statusHistory: { status: "IN_PRODUCTION", note: `Remake requested by the buyer: ${why}`, changedBy: buyerId, at: now } },
        },
    { returnDocument: "after" }
  ).lean();
  if (!order) throw new QcError("This video was already answered.");

  // Tell whoever ships it: the seller, or Flip Baz's admins for our own products.
  const title = approve ? "QC approved: ready to ship" : "Remake requested";
  const body = approve
    ? `${order.orderNumber}: the buyer approved the quality-check video. Pack it and ship it with tracking.`
    : `${order.orderNumber}: the buyer asked for a remake: "${why}". Fix it and upload a new video.`;
  const recipients = order.seller ? [order.seller] : (await User.find({ role: "ADMIN", isActive: { $ne: false } }).select("_id").lean()).map((u) => u._id);
  await Promise.all(
    recipients.map((id) =>
      notify(String(id), { type: "ORDER_STATUS", title, body, href: order.seller ? `/seller/orders/${order._id}` : `/admin/orders/${order._id}` })
    )
  );
}

/**
 * May this user watch the QC video at `url`? (buyer, seller, admin of that order)
 * @param {string} url
 * @param {{ id: string, role: string }} user
 */
export async function canViewQcVideo(url, user) {
  if (user.role === "ADMIN") return true;
  await connectDB();
  return Boolean(await Order.exists({ "qc.video": url, $or: [{ buyer: user.id }, { seller: user.id }] }));
}
