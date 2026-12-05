/**
 * One-off, safe-to-repeat data update for the seller marketplace rules:
 *
 *  1. Seller orders the buyer has already paid for (not cancelled) get their
 *     `sellerEarning` (product total + shipping; Flip Baz keeps the buyer's service charge) if missing.
 *  2. Delivered seller orders get `payoutAvailableAt` (delivery date + hold
 *     days) if missing, so they show up for payout.
 *  3. Paid orders a seller was already working on (past CONFIRMED) count as
 *     confirmed by the seller, so they aren't asked to confirm them again.
 *
 * Products need nothing: older seller products have no reviewStatus and are
 * treated as approved.
 *
 *   npm run migrate:marketplace          (deploy.sh runs it on every deploy)
 */
import { connectDB, disconnectDB, DB_NAME } from "../lib/db.js";
import { Order } from "../lib/models/index.js";
import { computeSellerEarning, payoutDate } from "../lib/marketplace.js";

async function main() {
  await connectDB();
  console.log(`• Marketplace migration on database "${DB_NAME}"`);

  const paid = await Order.find({
    seller: { $ne: null },
    status: { $nin: ["PENDING_PAYMENT", "CANCELLED"] },
    "sellerEarning.net": { $exists: false },
  })
    .select("subtotal shippingFee")
    .lean();
  for (const o of paid) {
    await Order.updateOne({ _id: o._id, "sellerEarning.net": { $exists: false } }, { $set: { sellerEarning: computeSellerEarning(o) } });
  }
  console.log(`  earnings recorded on ${paid.length} seller orders`);

  const delivered = await Order.find({ seller: { $ne: null }, status: "DELIVERED", payoutAvailableAt: { $exists: false } })
    .select("statusHistory updatedAt")
    .lean();
  for (const o of delivered) {
    const at = [...(o.statusHistory ?? [])].reverse().find((h) => h.status === "DELIVERED")?.at ?? o.updatedAt;
    await Order.updateOne({ _id: o._id, payoutAvailableAt: { $exists: false } }, { $set: { payoutAvailableAt: payoutDate(at) } });
  }
  console.log(`  payout dates set on ${delivered.length} delivered orders`);

  const started = await Order.updateMany(
    { seller: { $ne: null }, status: { $in: ["IN_PRODUCTION", "QC_PASSED", "SHIPPED", "DELIVERED"] }, sellerConfirmedAt: { $exists: false } },
    [{ $set: { sellerConfirmedAt: "$updatedAt" } }],
    { updatePipeline: true }
  );
  console.log(`  ${started.modifiedCount} orders already in progress marked as seller-confirmed`);

  await disconnectDB();
  console.log("✔ Done");
}

main().catch(async (err) => {
  console.error("✖ Migration failed:", err.message);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
