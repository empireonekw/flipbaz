import "server-only";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { LIVE_PRODUCT, MAX_SAVED_PRODUCTS, Product, SavedProduct } from "@/lib/models";
import { getProductsByIds } from "@/lib/catalog";

/**
 * "My listings": the catalog products a buyer has saved to sell on their
 * own store. Every function is scoped to one buyer id.
 */

/** Error whose message is safe to show the buyer. */
export class ListingError extends Error {}

/**
 * Ids of every product the buyer has saved (for the heart/bookmark state).
 * @param {string} buyerId
 * @returns {Promise<Set<string>>}
 */
export async function getSavedProductIds(buyerId) {
  await connectDB();
  const ids = await SavedProduct.find({ buyer: buyerId }).distinct("product");
  return new Set(ids.map(String));
}

/**
 * Save or unsave one product.
 * @param {string} buyerId
 * @param {string} productId
 * @param {boolean} save
 * @throws {ListingError}
 */
export async function setProductSaved(buyerId, productId, save) {
  if (!mongoose.isValidObjectId(productId)) throw new ListingError("That product doesn't exist.");
  await connectDB();
  if (!save) {
    await SavedProduct.deleteOne({ buyer: buyerId, product: productId });
    return;
  }
  const [exists, count] = await Promise.all([
    Product.exists({ _id: productId, ...LIVE_PRODUCT }),
    SavedProduct.countDocuments({ buyer: buyerId }),
  ]);
  if (!exists) throw new ListingError("That product is no longer available.");
  if (count >= MAX_SAVED_PRODUCTS) throw new ListingError(`You can save up to ${MAX_SAVED_PRODUCTS} products. Remove some first.`);
  await SavedProduct.updateOne({ buyer: buyerId, product: productId }, { $setOnInsert: { buyer: buyerId, product: productId } }, { upsert: true });
}

/**
 * The buyer's saved products, newest first, member-aware (prices only for
 * members). Products that were deactivated since are left out.
 * @param {string} buyerId
 * @param {{ isMember: boolean }} access
 * @returns {Promise<Object[]>} products, each with `savedAt`
 */
export async function getSavedProducts(buyerId, access) {
  await connectDB();
  const saved = await SavedProduct.find({ buyer: buyerId }).sort({ createdAt: -1 }).limit(MAX_SAVED_PRODUCTS).select("product createdAt").lean();
  const products = await getProductsByIds(saved.map((s) => String(s.product)), access);
  const savedAt = new Map(saved.map((s) => [String(s.product), s.createdAt.toISOString()]));
  return products.map((p) => ({ ...p, savedAt: savedAt.get(p._id) }));
}
