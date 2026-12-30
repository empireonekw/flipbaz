import "server-only";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Category, DropProduct, Order, Product, SavedProduct, User } from "@/lib/models";
import { serialize } from "@/lib/serialize";
import { slugify } from "@/lib/format";
import { deleteStoredFile, saveImage } from "@/lib/storage";
import { notify } from "@/lib/notifications";
import { newPhotosSaved, usableNewPhotos } from "./new-photos";
import { AdminError, assertId, escapeRegex, pageNum } from "./common";

/** Max photos per product. */
export const MAX_PRODUCT_IMAGES = 8;

/** Product cards per page: fills rows of 2, 3 and 4. */
const PAGE_SIZE = 24;

/**
 * Admin product list (includes inactive products and prices).
 * @param {{ q?: string, category?: string, status?: "active"|"inactive", seller?: string, page?: number }} filters
 *   seller: a SELLER's id, "sellers" for all sellers' products, or "flipbaz" for Flip Baz's own
 * @returns {Promise<{ items: Object[], total: number, page: number, pages: number, counts: { flipbaz: number, sellers: number } }>}
 *   counts: how many products of each side match the other filters
 */
export async function listProducts({ q, category, status, seller, page } = {}) {
  await connectDB();
  const where = {};
  if (mongoose.isValidObjectId(category)) where.category = category;
  if (status === "active") where.active = true;
  if (status === "inactive") where.active = false;
  const search = (q ?? "").trim().slice(0, 60);
  if (search) {
    const rx = new RegExp(escapeRegex(search), "i");
    where.$or = [{ title: rx }, { sku: rx }, { slug: rx }];
  }
  const owned = { ...where };
  if (seller === "flipbaz") owned.seller = null;
  else if (seller === "sellers") owned.seller = { $ne: null };
  else if (mongoose.isValidObjectId(seller)) owned.seller = seller;
  const [total, flipbaz, sellers] = await Promise.all([
    Product.countDocuments(owned),
    Product.countDocuments({ ...where, seller: null }),
    Product.countDocuments({ ...where, seller: { $ne: null } }),
  ]);
  // Deleting can empty the last page: show the new last one instead.
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const p = Math.min(pageNum(page), pages);
  const items = await Product.find(owned)
    .sort({ createdAt: -1, _id: -1 })
    .skip((p - 1) * PAGE_SIZE)
    .limit(PAGE_SIZE)
    .populate("category", "name")
    .populate("seller", "storeName name")
    .select("title slug sku images costPrice suggestedRetailPrice active category seller reviewStatus reviewNote dropProduct updatedAt")
    .lean();
  return { items: serialize(items), total, page: p, pages, counts: { flipbaz, sellers } };
}

/** Shop name of a SELLER, or null. @param {string} id */
export async function getSellerName(id) {
  await connectDB();
  const u = await User.findOne({ _id: id, role: "SELLER" }).select("name storeName").lean();
  return u ? u.storeName || u.name : null;
}

/** @param {string} id */
export async function getProduct(id) {
  await connectDB();
  if (!mongoose.isValidObjectId(id)) return null;
  return serialize(await Product.findById(id).lean());
}

/**
 * Create or update a product, including its photos.
 *
 * Photo handling: `keepImages` (in display order) are the existing photos to
 * keep, plus photos an admin fetched from links (lib/admin/photo-links.js);
 * `newFiles` are uploaded and appended. Removed photos are deleted from
 * storage only after the database save succeeds.
 *
 * @param {Object} input
 * @param {string} [input.id]          omit to create
 * @param {Object} input.data          validated productSchema output
 * @param {import("@/lib/models/shippingRule").ShippingRule | null} [input.shipping]  own shipping; null = none (follow shop or category), undefined = leave as it is
 * @param {string[]} input.keepImages  existing image URLs to keep, in order
 * @param {File[]} input.newFiles      new uploads
 * @param {string} [input.sellerId]    a SELLER saving their own product (omit for admins)
 * @returns {Promise<string>} product id
 * @throws {AdminError}
 */
export async function saveProduct({ id, data, shipping, keepImages = [], newFiles = [], sellerId }) {
  if (id) assertId(id, "Product");
  await connectDB();
  const existing = id ? await Product.findById(id) : null;
  if (id && !existing) throw new AdminError("Product not found.");
  if (sellerId && existing && String(existing.seller) !== String(sellerId)) throw new AdminError("Product not found.");
  if (!(await Category.exists({ _id: data.category }))) throw new AdminError("Choose a valid category.");

  const slug = data.slug || slugify(data.title);
  if (!slug) throw new AdminError("Enter a slug or a title with letters or numbers.");
  const clash = await Product.findOne({ $or: [{ slug }, { sku: data.sku }], _id: { $ne: existing?._id } }).select("slug sku").lean();
  if (clash) {
    throw new AdminError(clash.slug === slug ? `Another product already uses the slug "${slug}".` : `Another product already uses SKU ${data.sku}.`);
  }

  // Only keep URLs that really belong to this product, or that an admin just
  // fetched from a link (ignore anything injected).
  const current = existing?.images ?? [];
  const added = sellerId ? [] : await usableNewPhotos(keepImages.filter((u) => !current.includes(u)), "products");
  const kept = keepImages.filter((u) => current.includes(u) || added.includes(u));
  const files = newFiles.filter((f) => f && typeof f.arrayBuffer === "function" && f.size > 0);
  if (kept.length + files.length > MAX_PRODUCT_IMAGES) {
    throw new AdminError(`A product can have up to ${MAX_PRODUCT_IMAGES} photos.`);
  }

  const uploaded = [];
  try {
    for (const f of files) uploaded.push(await saveImage(f, { folder: "products" }));
  } catch (err) {
    await Promise.all(uploaded.map(deleteStoredFile));
    throw err;
  }

  const images = [...kept, ...uploaded];
  // A SELLER's new product, or a change to what buyers judge it by, goes to
  // admin review and stays hidden until approved. Small edits (sizes, colours,
  // preparation time, highlights) don't.
  const keyChanged =
    !existing ||
    existing.title !== data.title ||
    existing.description !== data.description ||
    existing.costPrice !== data.costPrice ||
    existing.suggestedRetailPrice !== data.suggestedRetailPrice ||
    String(existing.category) !== String(data.category) ||
    existing.images.length !== images.length ||
    existing.images.some((u, i) => u !== images[i]);
  const needsReview = Boolean(sellerId) && keyChanged;

  const doc = existing ?? new Product();
  doc.set({ ...data, slug, images });
  if (shipping !== undefined) doc.shipping = shipping ?? undefined;
  if (sellerId && !existing) doc.seller = sellerId;
  if (needsReview) {
    doc.reviewStatus = "PENDING";
    doc.reviewNote = undefined;
    doc.submittedAt = new Date();
  }
  try {
    await doc.save();
  } catch (err) {
    await Promise.all(uploaded.map(deleteStoredFile));
    if (err?.code === 11000) throw new AdminError("That slug or SKU is already in use.");
    throw err;
  }

  newPhotosSaved(added);
  const removed = current.filter((u) => !kept.includes(u));
  await Promise.all(removed.map(deleteStoredFile));
  return String(doc._id);
}

/**
 * Approve or reject a SELLER's product after review. Approved products go
 * live for buyers at once (if the seller has them switched on); a rejection
 * needs a reason, which the seller sees. The seller is notified either way.
 * @param {{ id: string, approve: boolean, note?: string, adminId: string }} input
 * @returns {Promise<{ sellerId: string, title: string }>}
 * @throws {AdminError}
 */
export async function reviewProduct({ id, approve, note = "", adminId }) {
  assertId(id, "Product");
  await connectDB();
  const p = await Product.findById(id);
  if (!p || !p.seller) throw new AdminError("Product not found.");
  if (!approve && !note.trim()) throw new AdminError("Tell the seller why, so they can fix it.");
  p.reviewStatus = approve ? "APPROVED" : "REJECTED";
  p.reviewNote = approve ? undefined : note.trim().slice(0, 500);
  p.reviewedAt = new Date();
  p.reviewedBy = adminId;
  await p.save();
  await notify(String(p.seller), {
    type: "PRODUCT_REVIEW",
    title: approve ? "Product approved" : "Product needs changes",
    body: approve ? `${p.title} is now live for buyers.` : `${p.title}: ${p.reviewNote}`,
    href: `/seller/products/${p._id}`,
  });
  return { sellerId: String(p.seller), title: p.title };
}

/**
 * Seller products waiting for review, oldest first, with the seller's name.
 * @returns {Promise<Object[]>}
 */
export async function listProductsForReview() {
  await connectDB();
  const items = await Product.find({ seller: { $ne: null }, reviewStatus: "PENDING" })
    .sort({ submittedAt: 1, createdAt: 1 })
    .populate("seller", "name storeName email")
    .populate("category", "name")
    .limit(100)
    .lean();
  return serialize(items);
}

/** How many seller products wait for review (admin badge). */
export async function countProductsForReview() {
  await connectDB();
  return Product.countDocuments({ seller: { $ne: null }, reviewStatus: "PENDING" });
}

/**
 * Flip a product's active flag.
 * @param {string} id
 * @param {string} [sellerId]  only this SELLER's product (omit for admins)
 * @returns {Promise<boolean>} new value
 */
export async function toggleProductActive(id, sellerId) {
  assertId(id, "Product");
  await connectDB();
  const p = await Product.findById(id).select("active seller");
  if (!p || (sellerId && String(p.seller) !== String(sellerId))) throw new AdminError("Product not found.");
  p.active = !p.active;
  await p.save();
  return p.active;
}

/**
 * Delete a product that has never been ordered. Ordered products should be
 * deactivated instead so order history keeps its links.
 * @param {string} id
 */
export async function deleteProduct(id) {
  assertId(id, "Product");
  await connectDB();
  const p = await Product.findById(id).select("images").lean();
  if (!p) throw new AdminError("Product not found.");
  if (await Order.exists({ "items.product": p._id })) {
    throw new AdminError("This product appears in orders. Deactivate it instead of deleting.");
  }
  await removeProducts([p]);
}

/**
 * Delete many products at once. The ones that were ever ordered are hidden
 * instead, so order history keeps its links.
 * @param {string[]} ids  at most MAX_BULK_DELETE
 * @returns {Promise<{ deleted: number, hidden: number }>}
 */
export async function deleteProducts(ids) {
  for (const id of ids) assertId(id, "Product");
  await connectDB();
  const products = await Product.find({ _id: { $in: ids } }).select("images").lean();
  const all = products.map((p) => p._id);
  const ordered = await Order.distinct("items.product", { "items.product": { $in: all } });
  const keep = new Set(ordered.map(String));
  const hide = all.filter((id) => keep.has(String(id)));
  if (hide.length) {
    await Product.updateMany({ _id: { $in: hide } }, { $set: { active: false }, $unset: { activateOnPhotos: "" } });
    await DropProduct.updateMany({ product: { $in: hide } }, { $set: { live: false } });
  }
  const remove = products.filter((p) => !keep.has(String(p._id)));
  await removeProducts(remove);
  return { deleted: remove.length, hidden: hide.length };
}

/**
 * Delete never-ordered products with their photos and buyers' saved links.
 * One that came from Instagram Dropshipping is switched off there too, or the
 * next sync would put it back.
 * @param {{ _id: Object, images?: string[] }[]} products
 */
async function removeProducts(products) {
  const _id = { $in: products.map((p) => p._id) };
  await DropProduct.updateMany({ product: _id }, { $set: { live: false }, $unset: { product: "" } });
  await Product.deleteMany({ _id });
  await SavedProduct.deleteMany({ product: _id });
  const files = products.flatMap((p) => p.images ?? []);
  for (let i = 0; i < files.length; i += 50) await Promise.all(files.slice(i, i + 50).map(deleteStoredFile));
}
