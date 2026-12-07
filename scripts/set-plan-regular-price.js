/**
 * Set the crossed-out ("regular") price on every membership plan:
 * `npm run plans:regular-price [perMonth]`
 *
 * The regular price is stored per plan as a total, so each plan gets
 * perMonth × its months (e.g. 2499 → Starter 2,499, Quarterly 7,497,
 * Half-Year 14,994, Annual 29,988). The plans' own prices are not changed.
 * Same as editing "Regular price" on each plan in Admin → Plans. Safe to repeat.
 *
 *   npm run plans:regular-price                 Rs 2,499 a month (default)
 *   npm run plans:regular-price -- 1999         another monthly figure
 *   npm run plans:regular-price -- --dry-run    show the result, change nothing
 *   npm run plans:regular-price -- --only-old   only plans still on the old
 *       launch price (Rs 1,499 a month crossed out). scripts/deploy.sh runs
 *       this on every deploy, so prices set in Admin → Plans are never undone.
 */
import { connectDB, disconnectDB, DB_NAME } from "../lib/db.js";
import { Plan } from "../lib/models/Plan.js";
import { formatPKR } from "../lib/format.js";

const dryRun = process.argv.includes("--dry-run");
const onlyOld = process.argv.includes("--only-old");
/** The crossed-out price per month that the first seed used. */
const OLD_PER_MONTH = 1499;
const perMonth = Number(process.argv.slice(2).find((a) => /^\d+$/.test(a)) ?? 2499);

if (!process.env.MONGODB_URI) {
  console.error("✖ MONGODB_URI is missing. Add it to .env.local (see .env.example).");
  process.exit(1);
}

try {
  console.log(`• Connecting to MongoDB (database "${DB_NAME}") …${dryRun ? " (dry run: nothing will change)" : ""}`);
  await connectDB();
  const all = await Plan.find().sort({ months: 1 }).lean();
  const plans = onlyOld ? all.filter((p) => p.regularPrice === OLD_PER_MONTH * p.months) : all;
  if (onlyOld && !plans.length) console.log("  No plans on the old crossed-out price: nothing to change.");
  for (const p of plans) {
    const regularPrice = perMonth * p.months;
    // A "was" price at or below the real price would show nothing (see lib/pricing.js).
    const shown = regularPrice > p.totalPrice;
    const save = shown ? Math.round((1 - p.totalPrice / regularPrice) * 100) : 0;
    console.log(
      `  ${p.name} (${p.months} mo): pays ${formatPKR(p.totalPrice)}, crossed out ${formatPKR(regularPrice)}` +
        (shown ? `, save ${save}%` : " (not above the price, so it won't show)"),
    );
    if (!dryRun) {
      await Plan.updateOne({ _id: p._id }, shown ? { $set: { regularPrice } } : { $unset: { regularPrice: 1 } });
    }
  }
  console.log(`✓ ${dryRun ? "Would update" : "Updated"} ${plans.length} plan(s) to ${formatPKR(perMonth)}/month crossed out.`);
} catch (err) {
  console.error(`✖ ${err.name}: ${err.message}`);
  process.exitCode = 1;
} finally {
  await disconnectDB();
}
