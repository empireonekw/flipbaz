import "server-only";
import { connectDB } from "@/lib/db";
import { Order, Payment } from "@/lib/models";

/**
 * Admin → Earnings: money in for a date range, grouped by day, week or month
 * (all in Pakistan time, UTC+5, no DST).
 *
 * - received:    APPROVED payments, dated by approval (reviewedAt)
 * - sellerShare: what sellers earn on those order payments (Order.sellerEarning.net,
 *                fixed at approval; Flip Baz's own orders and cancelled orders = 0)
 * - refunded:    orders refunded in the range (full order total)
 * - kept:        received − sellerShare − refunded (what stays with Flip Baz)
 */

const TZ = "Asia/Karachi";
const DAY_MS = 86_400_000;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
/** Longest range shown day by day before switching to weeks. */
const MAX_DAYS = 400;

/** "YYYY-MM-DD" of an instant, in Pakistan time. */
export const pkDay = (d) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(d));
/** UTC instant of Pakistan midnight at the start of a "YYYY-MM-DD" day. */
const pkStart = (iso) => new Date(`${iso}T00:00:00+05:00`);
const addDays = (iso, n) => pkDay(pkStart(iso).getTime() + n * DAY_MS + 6 * 3600e3);

/** ISO week key ("2026-W50") of a "YYYY-MM-DD" day, matching Mongo's %G-W%V. */
function isoWeekKey(iso) {
  const d = new Date(`${iso}T00:00:00Z`);
  const dayNum = d.getUTCDay() || 7; // Mon = 1 … Sun = 7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum); // Thursday decides the year
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
  const week = Math.ceil(((d - yearStart) / DAY_MS + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

const keyFor = (iso, group) => (group === "month" ? iso.slice(0, 7) : group === "week" ? isoWeekKey(iso) : iso);
const MONGO_FORMAT = { day: "%Y-%m-%d", week: "%G-W%V", month: "%Y-%m" };

/**
 * Quick ranges for the buttons above the calendar. `all` starts at the first
 * approved payment.
 * @param {string} today  "YYYY-MM-DD" (PKT)
 * @param {string} [firstDay]
 */
export function presetRanges(today, firstDay) {
  const month = today.slice(0, 7);
  const prevMonthEnd = addDays(`${month}-01`, -1);
  return [
    { id: "today", label: "Today", from: today, to: today },
    { id: "7d", label: "Last 7 days", from: addDays(today, -6), to: today },
    { id: "30d", label: "Last 30 days", from: addDays(today, -29), to: today },
    { id: "month", label: "This month", from: `${month}-01`, to: today },
    { id: "lastmonth", label: "Last month", from: `${prevMonthEnd.slice(0, 7)}-01`, to: prevMonthEnd },
    { id: "year", label: "This year", from: `${today.slice(0, 4)}-01-01`, to: today },
    { id: "all", label: "All time", from: firstDay ?? `${today.slice(0, 4)}-01-01`, to: today },
  ];
}

/**
 * Read ?from=&to=&group= safely. Defaults to this month; swaps a reversed
 * range; never later than today; picks a grouping that keeps the chart readable.
 * @param {{ from?: string, to?: string, group?: string }} q
 * @returns {{ from: string, to: string, group: "day"|"week"|"month", days: number, today: string }}
 */
export function parseRange(q) {
  const today = pkDay(new Date());
  let from = ISO_DAY.test(q.from ?? "") && !Number.isNaN(pkStart(q.from).getTime()) ? q.from : `${today.slice(0, 7)}-01`;
  let to = ISO_DAY.test(q.to ?? "") && !Number.isNaN(pkStart(q.to).getTime()) ? q.to : today;
  if (to > today) to = today;
  if (from > to) [from, to] = [to, from];
  const days = Math.round((pkStart(to) - pkStart(from)) / DAY_MS) + 1;
  let group = ["day", "week", "month"].includes(q.group) ? q.group : days <= 31 ? "day" : days <= 120 ? "week" : "month";
  if (group === "day" && days > MAX_DAYS) group = "week";
  return { from, to, group, days, today };
}

/**
 * Totals, a series per period, and the payments in the range.
 * @param {{ from: string, to: string, group: "day"|"week"|"month" }} range
 */
export async function getEarnings({ from, to, group }) {
  await connectDB();
  const start = pkStart(from);
  const end = pkStart(addDays(to, 1));
  const fmt = MONGO_FORMAT[group];

  const approvedInRange = { status: "APPROVED", reviewedAt: { $gte: start, $lt: end } };
  const [byPeriod, refundsByPeriod, pending, recent, first] = await Promise.all([
    Payment.aggregate([
      { $match: approvedInRange },
      // Works on older MongoDB too (no localField + pipeline, no $first).
      {
        $lookup: {
          from: "orders",
          let: { oid: "$order" },
          pipeline: [{ $match: { $expr: { $eq: ["$_id", "$$oid"] } } }, { $project: { seller: 1, status: 1, sellerEarning: 1 } }],
          as: "o",
        },
      },
      {
        $addFields: {
          period: { $dateToString: { format: fmt, date: "$reviewedAt", timezone: TZ } },
          share: {
            $let: {
              vars: { o: { $arrayElemAt: ["$o", 0] } },
              in: {
                $cond: [
                  { $and: [{ $eq: ["$purpose", "ORDER"] }, { $ne: ["$$o.seller", null] }, { $ne: ["$$o.status", "CANCELLED"] }] },
                  { $ifNull: ["$$o.sellerEarning.net", 0] },
                  0,
                ],
              },
            },
          },
        },
      },
      {
        $group: {
          _id: "$period",
          received: { $sum: "$amount" },
          membership: { $sum: { $cond: [{ $eq: ["$purpose", "MEMBERSHIP"] }, "$amount", 0] } },
          orders: { $sum: { $cond: [{ $eq: ["$purpose", "ORDER"] }, "$amount", 0] } },
          sellerShare: { $sum: "$share" },
          count: { $sum: 1 },
        },
      },
    ]),
    Order.aggregate([
      { $match: { refundedAt: { $gte: start, $lt: end } } },
      { $group: { _id: { $dateToString: { format: fmt, date: "$refundedAt", timezone: TZ } }, refunded: { $sum: "$total" }, n: { $sum: 1 } } },
    ]),
    Payment.aggregate([
      { $match: { status: "PENDING", createdAt: { $gte: start, $lt: end } } },
      { $group: { _id: null, amount: { $sum: "$amount" }, n: { $sum: 1 } } },
    ]),
    Payment.find(approvedInRange)
      .sort({ reviewedAt: -1 })
      .limit(50)
      .populate("user", "name email")
      .populate("order", "orderNumber")
      .select("purpose amount method reviewedAt user order membership")
      .lean(),
    Payment.findOne({ status: "APPROVED", reviewedAt: { $ne: null } }).sort({ reviewedAt: 1 }).select("reviewedAt").lean(),
  ]);

  // Every period in the range, including empty ones, in order.
  const keys = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const k = keyFor(d, group);
    if (keys.at(-1) !== k) keys.push(k);
  }
  const map = new Map(byPeriod.map((p) => [p._id, p]));
  const refunds = new Map(refundsByPeriod.map((r) => [r._id, r]));
  const series = keys.map((k) => {
    const p = map.get(k) ?? {};
    const refunded = refunds.get(k)?.refunded ?? 0;
    const received = p.received ?? 0;
    const sellerShare = p.sellerShare ?? 0;
    return {
      key: k,
      received,
      membership: p.membership ?? 0,
      orders: p.orders ?? 0,
      sellerShare,
      refunded,
      kept: received - sellerShare - refunded,
      count: p.count ?? 0,
    };
  });

  const sum = (f) => series.reduce((s, r) => s + r[f], 0);
  const totals = {
    received: sum("received"),
    membership: sum("membership"),
    orders: sum("orders"),
    sellerShare: sum("sellerShare"),
    refunded: sum("refunded"),
    kept: sum("kept"),
    count: sum("count"),
    pendingAmount: pending[0]?.amount ?? 0,
    pendingCount: pending[0]?.n ?? 0,
  };

  return {
    series,
    totals,
    payments: recent.map((p) => ({
      id: String(p._id),
      purpose: p.purpose,
      amount: p.amount,
      method: p.method,
      at: p.reviewedAt?.toISOString() ?? null,
      buyer: p.user ? { id: String(p.user._id), name: p.user.name, email: p.user.email } : null,
      order: p.order ? { id: String(p.order._id), number: p.order.orderNumber } : null,
    })),
    firstDay: first?.reviewedAt ? pkDay(first.reviewedAt) : null,
  };
}

/** Human label for a period key. */
export function periodLabel(key, group) {
  if (group === "month") {
    return new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${key}-01T12:00:00Z`));
  }
  if (group === "week") {
    const [y, w] = key.split("-W").map(Number);
    // Monday of ISO week w.
    const jan4 = new Date(Date.UTC(y, 0, 4));
    const mon = new Date(jan4.getTime() - ((jan4.getUTCDay() + 6) % 7) * DAY_MS + (w - 1) * 7 * DAY_MS);
    return `Week of ${new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(mon)}`;
  }
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${key}T12:00:00Z`));
}
