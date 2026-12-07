/**
 * Remove the old demo products: `npm run cleanup:demo`
 *
 * The first seed added a few placeholder products (photos under /seed/...).
 * Now that the real catalog is imported (`npm run import:products`), they
 * shouldn't show to buyers any more. Safe to run more than once, and safe on
 * the live database:
 *
 *   - Only Flip Baz's own products (no seller) whose photos are ALL seed
 *     placeholders are touched. Imported and seller products are never touched.
 *   - A demo product that an order points to is HIDDEN (active: false), not
 *     deleted, so that order's page keeps working.
 *   - The rest are deleted, along with any "saved product" bookmarks of them.
 *   - Afterwards, categories left with no products whose picture is a seed
 *     placeholder are deleted too (so the catalog filter has no empty ones).
 *
 *   npm run cleanup:demo              do it
 *   npm run cleanup:demo -- --dry-run show what would happen, change nothing
 */
import { connectDB, disconnectDB, DB_NAME } from "../lib/db.js";
import { Product } from "../lib/models/Product.js";
import { Category } from "../lib/models/Category.js";
import { Order } from "../lib/models/Order.js";
import { SavedProduct } from "../lib/models/SavedProduct.js";
import { ProductRequest } from "../lib/models/ProductRequest.js";

const dryRun = process.argv.includes("--dry-run");
const SEED_IMAGE = /^\/seed\//;

if (!process.env.MONGODB_URI) {
  console.error("✖ MONGODB_URI is missing. Add it to .env.local (see .env.example).");
  process.exit(1);
}

try {
  console.log(`• Connecting to MongoDB (database "${DB_NAME}") …${dryRun ? " (dry run: nothing will change)" : ""}`);
  await connectDB();

  // Demo products: Flip Baz's own, with at least one photo and every photo a seed placeholder.
  const demo = await Product.find({
    seller: null,
    "images.0": { $exists: true },
    images: { $not: { $elemMatch: { $not: SEED_IMAGE } } },
  })
    .select("title sku active")
    .lean();

  let deleted = 0;
  let hidden = 0;
  for (const p of demo) {
    const inOrder = await Order.exists({ "items.product": p._id });
    if (inOrder) {
      console.log(`  ~ ${p.sku} ${p.title}: used by an order, hidden instead of deleted`);
      if (!dryRun && p.active) await Product.updateOne({ _id: p._id }, { $set: { active: false } });
      hidden++;
    } else {
      console.log(`  − ${p.sku} ${p.title}: deleted`);
      if (!dryRun) {
        await SavedProduct.deleteMany({ product: p._id });
        await ProductRequest.updateMany({ product: p._id }, { $unset: { product: 1 } });
        await Product.deleteOne({ _id: p._id });
      }
      deleted++;
    }
  }

  // Seed categories that no product uses any more.
  let catsDeleted = 0;
  const seedCats = await Category.find({ image: SEED_IMAGE }).select("name").lean();
  for (const c of seedCats) {
    const used =
      (await Product.exists({ category: c._id })) || (await ProductRequest.exists({ category: c._id }));
    if (used) continue;
    console.log(`  − category "${c.name}": empty, deleted`);
    if (!dryRun) await Category.deleteOne({ _id: c._id });
    catsDeleted++;
  }

  console.log(
    `✓ ${dryRun ? "Would delete" : "Deleted"} ${deleted} demo product(s), ${dryRun ? "would hide" : "hid"} ${hidden}, ` +
      `${dryRun ? "would delete" : "deleted"} ${catsDeleted} empty categor${catsDeleted === 1 ? "y" : "ies"}.`,
  );
} catch (err) {
  console.error(`✖ ${err.name}: ${err.message}`);
  process.exitCode = 1;
} finally {
  await disconnectDB();
}
