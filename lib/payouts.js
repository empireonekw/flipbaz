import "server-only";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Order, SellerPayout, User } from "@/lib/models";
import { serialize } from "@/lib/serialize";
import { notify } from "@/lib/notifications";
import { formatPKR } from "@/lib/format";
import { SELLER_PAYOUT_HOLD_DAYS } from "@/lib/marketplace";

/**
 * Seller earnings and payouts.
 *
 * An order shipped by a SELLER carries `sellerEarning` (fixed when the buyer's
 * payment is approved). Once delivered it gets `payoutAvailableAt` (delivery +
 * hold days). When that date has passed and no payout covers it yet, it is
 * "available"; the admin pays it out and records a SellerPayout, which every
 * included order then points to (so nothing is ever paid twice).
 */

export class PayoutError extends Error {}

const oid = (id) => new mongoose.Types.ObjectId(String(id));
const IN_PROGRESS = ["CONFIRMED", "IN_PRODUCTION", "QC_PASSED", "SHIPPED"];

/** Orders whose earning can be paid out now. */
const dueFilter = (now = new Date()) => ({
  seller: { $ne: null },
  status: "DELIVERED",
  payoutAvailableAt: { $lte: now },
  payout: { $exists: false },
  "sellerEarning.net": { $gt: 0 },
});

/** Payout methods sellers can choose. */
export const PAYOUT_METHODS = Object.freeze({ JAZZCASH: "JazzCash", EASYPAISA: "EasyPaisa", BANK_TRANSFER: "Bank transfer" });

/**
 * A seller's earnings overview and recent orders.
 * @param {string} sellerId
 */
export async function getSellerEarnings(sellerId) {
  await connectDB();
  const sid = oid(sellerId);
  const now = new Date();
  const withEarning = { seller: sid, "sellerEarning.net": { $gt: 0 } };
  const sum = (match) =>
    Order.aggregate([{ $match: { ...withEarning, ...match } }, { $group: { _id: null, net: { $sum: "$sellerEarning.net" }, fee: { $sum: "$sellerEarning.commission" }, n: { $sum: 1 } } }]).then(
      (r) => r[0] ?? { net: 0, fee: 0, n: 0 }
    );

  const [inProgress, onHold, available, paid, nextRelease, orders, payouts, user] = await Promise.all([
    sum({ status: { $in: IN_PROGRESS } }),
    sum({ status: "DELIVERED", payoutAvailableAt: { $gt: now }, payout: { $exists: false } }),
    sum({ status: "DELIVERED", payoutAvailableAt: { $lte: now }, payout: { $exists: false } }),
    sum({ payout: { $exists: true } }),
    Order.findOne({ ...withEarning, status: "DELIVERED", payoutAvailableAt: { $gt: now }, payout: { $exists: false } })
      .sort({ payoutAvailableAt: 1 })
      .select("payoutAvailableAt")
      .lean(),
    Order.find({ ...withEarning, status: { $ne: "PENDING_PAYMENT" } })
      .sort({ createdAt: -1 })
      .limit(50)
      .select("orderNumber status sellerEarning payoutAvailableAt payout createdAt items.title items.qty")
      .lean(),
    SellerPayout.find({ seller: sid }).sort({ paidAt: -1 }).limit(20).select("-account.accountNumber").lean(),
    User.findById(sid).select("payoutAccount").lean(),
  ]);

  return serialize({
    inProgress,
    onHold,
    available,
    paid,
    nextReleaseAt: nextRelease?.payoutAvailableAt ?? null,
    orders,
    payouts,
    account: user?.payoutAccount?.method ? user.payoutAccount : null,
    holdDays: SELLER_PAYOUT_HOLD_DAYS,
  });
}

/**
 * Save where a seller wants to be paid.
 * @param {string} sellerId
 * @param {{ method: string, accountTitle: string, accountNumber: string, bankName?: string }} account
 */
export async function savePayoutAccount(sellerId, account) {
  await connectDB();
  await User.updateOne(
    { _id: sellerId, role: "SELLER" },
    {
      $set: {
        payoutAccount: {
          method: account.method,
          accountTitle: account.accountTitle,
          accountNumber: account.accountNumber,
          bankName: account.method === "BANK_TRANSFER" ? account.bankName : undefined,
        },
      },
    }
  );
}

/**
 * Admin: sellers with money ready to pay now, plus what's still on hold.
 * @returns {Promise<{ due: Object[], onHoldTotal: number, onHoldOrders: number }>}
 */
export async function listSellersDue() {
  await connectDB();
  const now = new Date();
  const [dueAgg, holdAgg] = await Promise.all([
    Order.aggregate([
      { $match: dueFilter(now) },
      {
        $group: {
          _id: "$seller",
          amount: { $sum: "$sellerEarning.net" },
          commission: { $sum: "$sellerEarning.commission" },
          serviceCharges: { $sum: { $ifNull: ["$serviceCharge", 0] } },
          orders: { $sum: 1 },
          since: { $min: "$payoutAvailableAt" },
        },
      },
      { $sort: { since: 1 } },
    ]),
    Order.aggregate([
      { $match: { seller: { $ne: null }, status: "DELIVERED", payoutAvailableAt: { $gt: now }, payout: { $exists: false } } },
      { $group: { _id: null, amount: { $sum: "$sellerEarning.net" }, orders: { $sum: 1 } } },
    ]),
  ]);
  const users = await User.find({ _id: { $in: dueAgg.map((d) => d._id) } })
    .select("name storeName email phone payoutAccount")
    .lean();
  const byId = new Map(users.map((u) => [String(u._id), u]));
  return serialize({
    due: dueAgg.map((d) => ({ ...d, seller: byId.get(String(d._id)) ?? null })),
    onHoldTotal: holdAgg[0]?.amount ?? 0,
    onHoldOrders: holdAgg[0]?.orders ?? 0,
  });
}

/** Number of sellers waiting for a payout (admin badge). */
export async function countSellersDue() {
  await connectDB();
  const r = await Order.aggregate([{ $match: dueFilter() }, { $group: { _id: "$seller" } }, { $count: "n" }]);
  return r[0]?.n ?? 0;
}

/**
 * Admin records that they sent a seller everything currently payable. Claims
 * the orders first (so a double click or two admins can't pay twice), then
 * totals exactly what was claimed.
 * @param {{ sellerId: string, reference: string, note?: string, adminId: string }} input
 * @returns {Promise<{ amount: number, orders: number }>}
 * @throws {PayoutError}
 */
export async function markSellerPaid({ sellerId, reference, note = "", adminId }) {
  if (!mongoose.isValidObjectId(sellerId)) throw new PayoutError("Seller not found.");
  const ref = String(reference ?? "").trim().slice(0, 80);
  if (ref.length < 3) throw new PayoutError("Enter the transaction ID or bank reference.");
  await connectDB();
  const seller = await User.findOne({ _id: sellerId, role: "SELLER" }).select("payoutAccount").lean();
  if (!seller) throw new PayoutError("Seller not found.");
  if (!seller.payoutAccount?.method) throw new PayoutError("This seller hasn't added a payout account yet.");

  const now = new Date();
  const payout = await SellerPayout.create({
    seller: sellerId,
    amount: 0,
    method: seller.payoutAccount.method,
    account: {
      accountTitle: seller.payoutAccount.accountTitle,
      accountNumber: seller.payoutAccount.accountNumber,
      bankName: seller.payoutAccount.bankName,
    },
    reference: ref,
    note: note.trim().slice(0, 300) || undefined,
    paidBy: adminId,
    paidAt: now,
  });

  await Order.updateMany({ ...dueFilter(now), seller: oid(sellerId) }, { $set: { payout: payout._id } });
  const claimed = await Order.find({ payout: payout._id }).select("_id sellerEarning").lean();
  if (!claimed.length) {
    await SellerPayout.deleteOne({ _id: payout._id });
    throw new PayoutError("Nothing is payable to this seller right now.");
  }
  const amount = claimed.reduce((n, o) => n + (o.sellerEarning?.net ?? 0), 0);
  const commission = claimed.reduce((n, o) => n + (o.sellerEarning?.commission ?? 0), 0);
  await SellerPayout.updateOne({ _id: payout._id }, { $set: { amount, commission, orders: claimed.map((o) => o._id) } });

  await notify(String(sellerId), {
    type: "PAYOUT",
    title: "Payout sent",
    body: `${formatPKR(amount)} for ${claimed.length} ${claimed.length === 1 ? "order" : "orders"} was sent to your ${PAYOUT_METHODS[seller.payoutAccount.method]} account. Ref ${ref}.`,
    href: "/seller/earnings",
  });
  return { amount, orders: claimed.length };
}

/**
 * Admin: recent payouts, newest first.
 * @param {number} [limit]
 */
export async function listRecentPayouts(limit = 30) {
  await connectDB();
  const items = await SellerPayout.find().sort({ paidAt: -1 }).limit(limit).populate("seller", "name storeName").lean();
  return serialize(items);
}
