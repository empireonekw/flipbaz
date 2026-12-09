/**
 * Keep ONE admin account and delete every other admin:
 * `npm run admins:keep -- <email-to-keep> [--dry-run]`
 *
 *   npm run admins:keep -- letsrank69@gmail.com --dry-run   show what would go
 *   npm run admins:keep -- letsrank69@gmail.com             delete the others
 *
 * Refuses to run if the account to keep is missing or is not an admin, so you
 * can never end up with no admin. Only ADMIN accounts are touched.
 *
 * A removed admin's own leftovers go too (notifications, saved products,
 * support chat, and any test orders/payments/memberships they placed as a
 * buyer). Records they handled for others stay: order history then shows
 * "system" / "Flip Baz" where their name used to be.
 *
 * Note: `npm run seed` recreates the ADMIN_EMAIL admin from .env.local, and
 * `npm run seed:accounts` (run on every deploy) recreates the admins listed in
 * scripts/seed-accounts.js. Remove an admin from there too, or it comes back.
 */
import { connectDB, disconnectDB, DB_NAME } from "../lib/db.js";
import {
  ChatMessage,
  Conversation,
  Membership,
  Notification,
  Order,
  Payment,
  SavedProduct,
  User,
} from "../lib/models/index.js";

const dryRun = process.argv.includes("--dry-run");
const keepEmail = process.argv.slice(2).find((a) => a.includes("@"))?.trim().toLowerCase();

if (!keepEmail) {
  console.error("✖ Say which admin to keep, e.g.  npm run admins:keep -- name@example.com --dry-run");
  process.exit(1);
}
if (!process.env.MONGODB_URI) {
  console.error("✖ MONGODB_URI is missing. Add it to .env.local (see .env.example).");
  process.exit(1);
}

try {
  console.log(`• Connecting to MongoDB (database "${DB_NAME}") …${dryRun ? " (dry run: nothing will change)" : ""}`);
  await connectDB();

  const keep = await User.findOne({ email: keepEmail }).select("email role isActive").lean();
  if (!keep || keep.role !== "ADMIN") {
    console.error(`✖ ${keepEmail} is not an admin account here, so nothing was changed.`);
    process.exitCode = 1;
  } else {
    if (keep.isActive === false && !dryRun) await User.updateOne({ _id: keep._id }, { $set: { isActive: true } });
    console.log(`  ✓ keeping ${keep.email}`);
    const others = await User.find({ role: "ADMIN", _id: { $ne: keep._id } }).select("name email").lean();
    if (!others.length) console.log("  No other admins: nothing to delete.");

    for (const a of others) {
      const id = a._id;
      const [orders, payments, memberships] = await Promise.all([
        Order.countDocuments({ buyer: id }),
        Payment.countDocuments({ user: id }),
        Membership.countDocuments({ user: id }),
      ]);
      const own = [orders && `${orders} own order(s)`, payments && `${payments} payment(s)`, memberships && `${memberships} membership(s)`].filter(Boolean);
      console.log(`  ${dryRun ? "would delete" : "- deleting"} ${a.email} (${a.name})${own.length ? `, with ${own.join(", ")}` : ""}`);
      if (dryRun) continue;

      const conversation = await Conversation.findOne({ buyer: id }).select("_id").lean();
      await Promise.all([
        Order.deleteMany({ buyer: id }),
        Payment.deleteMany({ user: id }),
        Membership.deleteMany({ user: id }),
        Notification.deleteMany({ user: id }),
        SavedProduct.deleteMany({ buyer: id }),
        conversation ? ChatMessage.deleteMany({ conversation: conversation._id }) : null,
        conversation ? Conversation.deleteOne({ _id: conversation._id }) : null,
      ]);
      await User.deleteOne({ _id: id });
    }
    console.log(dryRun ? "✓ Dry run done. Run again without --dry-run to delete." : "✓ Done.");
  }
} catch (err) {
  console.error(`✖ ${err.name}: ${err.message}`);
  process.exitCode = 1;
} finally {
  await disconnectDB();
}
