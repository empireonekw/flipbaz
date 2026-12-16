import "server-only";
import { notify } from "@/lib/notifications";
import { connectDB } from "@/lib/db";
import { Order, Product, User } from "@/lib/models";
import { serialize } from "@/lib/serialize";
import { AdminError, assertId, escapeRegex } from "./common";

/**
 * SELLER accounts (they list their own products and ship them) with their
 * product and order counts, for Admin → Sellers.
 * @param {{ q?: string }} [filters]
 */
/** Seller verification filters on Admin → Sellers. */
export const SELLER_FILTERS = {
  verified: { label: "Verified", match: { "sellerVerification.status": "APPROVED" } },
  review: { label: "Waiting for review", match: { "sellerVerification.status": "PENDING" } },
  unverified: { label: "Not verified", match: { "sellerVerification.status": { $nin: ["APPROVED", "PENDING"] } } },
};

/** How many sellers are in each verification filter. */
export async function countSellersByFilter() {
  await connectDB();
  const entries = await Promise.all(
    Object.entries(SELLER_FILTERS).map(async ([k, f]) => [k, await User.countDocuments({ role: "SELLER", ...f.match })])
  );
  return Object.fromEntries(entries);
}

export async function listSellers({ q, filter } = {}) {
  await connectDB();
  const match = { role: "SELLER", ...(SELLER_FILTERS[filter]?.match ?? {}) };
  const search = (q ?? "").trim().slice(0, 60);
  if (search) {
    const rx = new RegExp(escapeRegex(search), "i");
    match.$or = [{ name: rx }, { email: rx }, { phone: rx }, { city: rx }, { storeName: rx }];
  }
  const users = await User.find(match).sort({ createdAt: -1 }).limit(200).select("name email phone whatsapp city storeName isActive createdAt sellerVerification.status sellerVerification.submittedAt").lean();
  // Waiting for review first, then newest.
  const rank = (u) => (u.sellerVerification?.status === "PENDING" ? 0 : 1);
  users.sort((a, b) => rank(a) - rank(b));
  const ids = users.map((u) => u._id);
  const [products, orders] = await Promise.all([
    Product.aggregate([{ $match: { seller: { $in: ids } } }, { $group: { _id: "$seller", n: { $sum: 1 }, live: { $sum: { $cond: ["$active", 1, 0] } } } }]),
    Order.aggregate([
      { $match: { seller: { $in: ids }, status: { $ne: "PENDING_PAYMENT" } } },
      {
        $group: {
          _id: "$seller",
          n: { $sum: 1 },
          toShip: { $sum: { $cond: [{ $in: ["$status", ["CONFIRMED", "IN_PRODUCTION", "QC_PASSED"]] }, 1, 0] } },
        },
      },
    ]),
  ]);
  const p = new Map(products.map((x) => [String(x._id), x]));
  const o = new Map(orders.map((x) => [String(x._id), x]));
  return serialize(
    users.map((u) => ({
      ...u,
      products: p.get(String(u._id))?.n ?? 0,
      liveProducts: p.get(String(u._id))?.live ?? 0,
      orders: o.get(String(u._id))?.n ?? 0,
      toShip: o.get(String(u._id))?.toShip ?? 0,
    }))
  );
}

/**
 * Disable or re-enable a seller. Disabling signs them out everywhere and
 * hides all their products from the catalog; re-enabling does not re-show
 * products (the seller or an admin turns them back on).
 * @param {string} userId
 * @param {boolean} active
 */
export async function setSellerActive(userId, active) {
  assertId(userId, "Seller");
  await connectDB();
  const update = active ? { $set: { isActive: true } } : { $set: { isActive: false }, $inc: { sessionVersion: 1 } };
  const res = await User.updateOne({ _id: userId, role: "SELLER" }, update);
  if (!res.matchedCount) throw new AdminError("Seller not found.");
  if (!active) await Product.updateMany({ seller: userId }, { $set: { active: false } });
}

/**
 * Send every unverified, active seller an Updates-feed alert asking them to
 * verify their account. One reminder per seller per day (same key), so
 * pressing the button twice doesn't spam them.
 * @returns {Promise<number>} sellers reminded
 */
export async function remindUnverifiedSellers() {
  await connectDB();
  const sellers = await User.find({ role: "SELLER", isActive: { $ne: false }, ...SELLER_FILTERS.unverified.match }).select("_id sellerVerification.status").lean();
  const day = new Date().toISOString().slice(0, 10);
  await Promise.all(
    sellers.map((s) =>
      notify(String(s._id), {
        type: "GENERAL",
        title: s.sellerVerification?.status === "REJECTED" ? "Please send your ID again" : "Verify your account to start selling",
        body:
          s.sellerVerification?.status === "REJECTED"
            ? "Your last ID check was not approved. Send clear photos again so you can list products."
            : "Send your CNIC, driving licence or passport and a quick selfie. Once we approve it, you can list your products.",
        href: "/seller/verify",
        key: `verify-reminder:${day}`,
      })
    )
  );
  return sellers.length;
}
