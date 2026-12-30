import "server-only";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Category, Product, User } from "@/lib/models";
import { slugify } from "@/lib/format";
import { getUsdRate, saveDollarRate } from "@/lib/settings";
import { SHEET_CURRENCIES, currencyIn } from "@/lib/currency";
import { deleteStoredFile } from "@/lib/storage";
import { AdminError, assertId } from "./common";
import { downloadImages } from "./dropship";

/**
 * Import products from a sheet (Excel, CSV or Google Sheet): Flip Baz's own
 * (Admin → Products → Add from sheet) or one SELLER's (Admin → Sellers →
 * Import products). `owner` is FLIPBAZ_OWNER or the seller's id. Each row (e.g. one rug
 * size) becomes one product. Prices get the admin's markup and are converted
 * to rupees: pounds and euros → dollars (rate on the form) → rupees (saved
 * dollar rate). Products are
 * approved at once (an admin imported them) but stay hidden until a photo has
 * been downloaded ("Fetch photos"). Re-importing updates products by SKU.
 */

/** `owner` value for Flip Baz's own products. */
export const FLIPBAZ_OWNER = "flipbaz";

/**
 * `Product.seller` value for an owner. Anything that isn't a seller id or
 * FLIPBAZ_OWNER is refused, so a bad id never turns into "our products".
 * @param {string} owner
 * @returns {mongoose.Types.ObjectId | null}
 */
function sellerOf(owner) {
  if (owner === FLIPBAZ_OWNER) return null;
  assertId(owner, "Seller");
  return new mongoose.Types.ObjectId(owner);
}

const MAX_PHOTOS = 8;
const norm = (h) => String(h ?? "").toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z0-9]/g, "");

/** Column names we understand (normalised) → field. */
const ALIASES = {
  sku: ["sku", "code", "productcode", "itemcode", "skucode"],
  title: ["producttitle", "title", "productname", "name", "itemname"],
  price: ["price", "pricemsrp", "msrp", "cost", "costprice", "wholesaleprice", "ourprice"],
  active: ["skuactive", "active", "status"],
  description: ["description", "productdescription", "details"],
  size: ["sizeoption", "size", "variant"],
  actualSize: ["actualsize", "dimensions", "sizesfeet", "sizecm", "sizescm"],
  material: ["material", "fabric"],
  color: ["primarycolor", "color", "colour"],
  collection: ["collection", "series"],
};

/**
 * Fix text exported with a broken character (U+FFFD "�"): "d�cor" → "décor",
 * "5' � 7'" → "5' × 7'", other cases (an em dash in the original) → "–".
 */
function clean(text) {
  return String(text ?? "")
    .replace(/d�cor/gi, (m) => (m[0] === "D" ? "Décor" : "décor"))
    .replace(/(\d['"]?)\s*�\s*(\d)/g, "$1 × $2")
    .replace(/\s*�\s*/g, " – ")
    .replace(/\s+\n/g, "\n")
    .trim();
}

/** Columns whose links are web pages, not photos. */
const PAGE_LINK_COLUMNS = new Set(["producturl", "productlink", "productpage", "pageurl", "sourceurl", "storeurl", "website", "videourl", "videolink"]);

/** "£1,299.50" → 1299.5, "1.299,50 €" → 1299.5, "153" → 153; null when not a price. */
const money = (v) => {
  let s = String(v ?? "").replace(/[^0-9.,]/g, "");
  if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
  const n = Number(s.replace(/,/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
};

/**
 * Find the header row and the columns we know.
 * @param {string[][]} rows
 */
function findColumns(rows) {
  for (let r = 0; r < Math.min(rows.length, 6); r++) {
    // A column without a name can be labelled in the row above (grouped headers).
    const above = r > 0 ? rows[r - 1] : [];
    const width = Math.max(rows[r].length, above.length);
    const head = Array.from({ length: width }, (_, i) => norm(rows[r][i]) || norm(above[i]));
    const col = {};
    for (const [field, names] of Object.entries(ALIASES)) {
      const i = head.findIndex((h) => names.includes(h));
      if (i >= 0) col[field] = i;
    }
    const bullets = head.map((h, i) => (/^bulletpoint\d*$|^bullet\d*$|^feature\d*$/.test(h) ? i : -1)).filter((i) => i >= 0);
    const pageLinks = new Set(head.flatMap((h, i) => (PAGE_LINK_COLUMNS.has(h) ? [i] : [])));
    // What the price heading says, e.g. "Price (£)".
    const priceHead = `${rows[r][col.price] ?? ""} ${above[col.price] ?? ""}`;
    if (col.title != null && col.price != null) return { headerRow: r, col, bullets, pageLinks, priceHead };
  }
  throw new AdminError('Couldn\'t find the columns. The sheet needs a "Product Title" (or "Title") and a "Price" column in its header row.');
}

/**
 * Sheet rows → product drafts.
 * @param {string[][]} rows
 * @returns {{ items: Object[], problems: string[], currency: string|null }}
 *   currency: the one named in the price heading (or the first prices), if any
 */
export function readSupplierRows(rows) {
  const { headerRow, col, bullets, pageLinks, priceHead } = findColumns(rows);
  const currency = currencyIn(priceHead) ?? currencyIn(rows.slice(headerRow + 1, headerRow + 21).map((c) => c[col.price] ?? "").join(" "));
  const items = [];
  const problems = [];
  const seen = new Set();
  rows.slice(headerRow + 1).forEach((cells, i) => {
    const line = headerRow + i + 2;
    const get = (f) => (col[f] == null ? "" : clean(cells[col[f]]));
    if (/^(no|inactive|false|0)$/i.test(get("active"))) return;
    const baseTitle = get("title");
    if (!baseTitle) return problems.push(`Row ${line}: no product title, skipped.`);
    const price = money(cells[col.price]);
    if (price == null) return problems.push(`Row ${line} (${baseTitle}): no valid price, skipped.`);
    const size = get("size");
    const title = (size && !baseTitle.toLowerCase().includes(size.toLowerCase()) ? `${baseTitle} – ${size}` : baseTitle).slice(0, 120);
    const rawSku = get("sku") || `${baseTitle} ${size}`;
    const sku = rawSku.toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
    if (!sku) return problems.push(`Row ${line}: no SKU, skipped.`);
    if (seen.has(sku)) return problems.push(`Row ${line}: SKU ${sku} appears twice, second one skipped.`);
    seen.add(sku);

    const points = bullets.map((b) => clean(cells[b])).filter(Boolean);
    const description = [get("description"), points.length ? points.map((p) => `• ${p}`).join("\n") : ""].filter(Boolean).join("\n\n").slice(0, 4000) || title;
    const photos = [...new Set(cells.filter((c, i) => !pageLinks.has(i) && /^https?:\/\//i.test(String(c ?? "").trim())).map((c) => String(c).trim()))].slice(0, MAX_PHOTOS);

    items.push({
      sku,
      title,
      price,
      description,
      size,
      dimensions: get("actualSize").replace(/^actual size:\s*/i, "").slice(0, 80),
      material: get("material").slice(0, 120),
      color: get("color").slice(0, 40),
      photos,
    });
  });
  return { items, problems, currency };
}

/** The import category: an existing one, or create one by name. */
async function resolveCategory({ categoryId, newCategory }) {
  if (categoryId && mongoose.isValidObjectId(categoryId)) {
    const c = await Category.findById(categoryId).select("_id").lean();
    if (c) return c._id;
  }
  const name = String(newCategory ?? "").trim().slice(0, 60);
  if (!name) throw new AdminError("Choose a category, or type a name for a new one.");
  const slug = slugify(name);
  if (!slug) throw new AdminError("Use letters or numbers in the category name.");
  const existing = await Category.findOne({ slug }).select("_id").lean();
  return existing?._id ?? (await Category.create({ name, slug }))._id;
}

async function freeSlug(title, sku, ownId) {
  const base = slugify(`${title} ${sku}`) || slugify(sku);
  for (let i = 0; i < 20; i++) {
    const slug = i ? `${base}-${i + 1}` : base;
    if (!(await Product.exists({ slug, _id: { $ne: ownId } }))) return slug;
  }
  return `${base}-${Date.now().toString(36)}`;
}

/**
 * Create or update the owner's products from sheet rows.
 * @param {{ owner: string, rows: string[][], markupPct: number, currency: "AUTO"|"GBP"|"EUR"|"USD"|"PKR", dollarRates?: { GBP?: number|null, EUR?: number|null }, retailPct: number, categoryId?: string, newCategory?: string, processingDays?: number }} input
 *   currency "AUTO" = whatever the sheet's price column says; dollarRates = US dollars per £1 / €1
 * @returns {Promise<{ added: number, updated: number, photosQueued: number, skipped: number, problems: string[], example: Object }>}
 */
export async function importProducts({ owner, rows, markupPct, currency: chosen, dollarRates = {}, retailPct, categoryId, newCategory, processingDays = 5 }) {
  const seller = sellerOf(owner);
  await connectDB();
  if (seller && !(await User.exists({ _id: seller, role: "SELLER" }))) throw new AdminError("Seller not found.");
  const { items, problems, currency: inSheet } = readSupplierRows(rows);
  if (!items.length) throw new AdminError(problems[0] ?? "No products found in the sheet.");

  // A wrong currency puts every price wrong, so never guess or overrule the sheet.
  const currency = chosen === "AUTO" ? inSheet : chosen;
  if (!currency) throw new AdminError("The sheet doesn't say which currency its prices are in. Choose it under \u201cPrices in the sheet are in\u201d.");
  if (inSheet && inSheet !== currency) {
    throw new AdminError(`The sheet's price column is in ${SHEET_CURRENCIES[inSheet].label}, but you chose ${SHEET_CURRENCIES[currency].label}. Choose the right one and import again.`);
  }
  const foreign = currency === "GBP" || currency === "EUR";
  const toDollars = foreign ? Number(dollarRates[currency]) : 1;
  if (foreign && !(toDollars >= 0.2 && toDollars <= 5)) throw new AdminError(`Enter how many US dollars ${SHEET_CURRENCIES[currency].symbol}1 is worth (for example 1.25).`);
  const usdRate = currency === "PKR" ? null : await getUsdRate();
  const rate = usdRate ? toDollars * usdRate : 1;
  const category = await resolveCategory({ categoryId, newCategory });
  if (foreign) await saveDollarRate(currency, toDollars);

  const existing = new Map((await Product.find({ sku: { $in: items.map((i) => i.sku) } }).select("sku seller dropProduct images importImages").lean()).map((p) => [p.sku, p]));
  let added = 0;
  let updated = 0;
  let photosQueued = 0;
  for (const it of items) {
    const old = existing.get(it.sku);
    if (old && String(old.seller ?? "") !== String(seller ?? "")) {
      problems.push(`${it.sku}: this SKU already belongs to ${old.seller ? (seller ? "another seller" : "a seller's product") : "a Flip Baz product"}, skipped.`);
      continue;
    }
    if (old?.dropProduct) {
      problems.push(`${it.sku}: this product comes from Instagram Dropshipping, so change it there. Skipped.`);
      continue;
    }
    const cost = Math.round(it.price * (1 + markupPct / 100) * rate);
    const fields = {
      title: it.title,
      description: it.description,
      category,
      sku: it.sku,
      costPrice: cost,
      suggestedRetailPrice: Math.round(cost * (1 + retailPct / 100)),
      sizes: it.size ? [it.size] : [],
      colors: it.color ? [it.color] : [],
      material: it.material || undefined,
      dimensions: it.dimensions || undefined,
      processingDays,
      seller,
      reviewStatus: "APPROVED",
      reviewedAt: new Date(),
    };
    const linksChanged = it.photos.length && it.photos.join(" ") !== (old?.importImages ?? []).join(" ");
    if (old) {
      const set = { ...fields };
      if (linksChanged) Object.assign(set, { pendingImages: it.photos, importImages: it.photos, failedImages: [] });
      await Product.updateOne({ _id: old._id }, { $set: set, ...(linksChanged ? { $unset: { imageError: "" } } : {}) });
      updated += 1;
    } else {
      const doc = new Product({
        ...fields,
        slug: await freeSlug(it.title, it.sku),
        images: [],
        active: false,
        activateOnPhotos: true,
        pendingImages: it.photos,
        importImages: it.photos,
      });
      await doc.save();
      added += 1;
    }
    if (linksChanged) photosQueued += 1;
  }
  // The first price worked through, so the admin can check the conversion.
  const first = items[0].price;
  const example = {
    currency,
    toDollars: foreign ? toDollars : null,
    usdRate,
    price: first,
    dollars: usdRate ? Math.round(first * toDollars * 100) / 100 : null,
    rupees: Math.round(first * rate),
    final: Math.round(first * (1 + markupPct / 100) * rate),
  };
  return { added, updated, photosQueued, skipped: problems.length, problems: problems.slice(0, 50), example };
}

/**
 * Counts for the import page ("incomplete" = fewer photos than the sheet listed).
 * Products added by hand have no importImages: $expr must allow for
 * that ($ifNull), because Mongo may run it before the "importImages.0" check.
 */
export async function importStats(owner) {
  const sid = sellerOf(owner);
  await connectDB();
  const [total, live, waiting, failed, incomplete, reasons] = await Promise.all([
    Product.countDocuments({ seller: sid }),
    Product.countDocuments({ seller: sid, active: true }),
    Product.countDocuments({ seller: sid, "pendingImages.0": { $exists: true } }),
    Product.countDocuments({ seller: sid, "failedImages.0": { $exists: true } }),
    Product.countDocuments({
      seller: sid,
      "importImages.0": { $exists: true },
      "pendingImages.0": { $exists: false },
      "failedImages.0": { $exists: false },
      $expr: { $lt: [{ $size: { $ifNull: ["$images", []] } }, { $min: [{ $size: { $ifNull: ["$importImages", []] } }, MAX_PHOTOS] }] },
    }),
    Product.aggregate([
      { $match: { seller: sid, "failedImages.0": { $exists: true }, imageError: { $type: "string" } } },
      { $group: { _id: "$imageError", n: { $sum: 1 } } },
      { $sort: { n: -1 } },
      { $limit: 3 },
    ]),
  ]);
  return { total, live, waiting, failed, incomplete, reasons: reasons.map((r) => ({ reason: r._id, n: r.n })) };
}

/**
 * Download queued photos for the owner's next few products. Saved
 * photos are added to the product (a product imported hidden is switched on
 * once it has one); links that fail are kept in `failedImages` with the
 * reason, for "Retry failed".
 * @returns {Promise<{ processed: number, saved: number, failed: number, remaining: number }>}
 */
export async function fetchImportPhotos(owner, batch = 4) {
  const seller = sellerOf(owner);
  await connectDB();
  const products = await Product.find({ seller, "pendingImages.0": { $exists: true } })
    .sort({ createdAt: 1 })
    .limit(batch)
    .select("images pendingImages failedImages importImages activateOnPhotos")
    .lean();
  let saved = 0;
  let failed = 0;
  await Promise.all(
    products.map(async (p) => {
      // A fresh import (pending = the imported set) replaces old photos; a retry adds to them.
      const fresh = (p.pendingImages ?? []).join(" ") === (p.importImages ?? []).join(" ") && !(p.failedImages ?? []).length;
      const keep = fresh ? [] : [...(p.images ?? [])];
      const got = [];
      const bad = [];
      let reason = "";
      for (const link of p.pendingImages) {
        if (keep.length + got.length >= MAX_PHOTOS) break;
        try {
          const urls = await downloadImages(link, "products", MAX_PHOTOS - keep.length - got.length);
          got.push(...urls);
          saved += urls.length;
        } catch (err) {
          bad.push(link);
          reason = err?.message && err.name !== "TypeError" ? String(err.message) : "Couldn't download this photo.";
          failed += 1;
        }
      }
      const set = { pendingImages: [], failedImages: bad };
      const unset = {};
      if (reason) set.imageError = reason.slice(0, 200);
      else unset.imageError = "";
      if (got.length || fresh) set.images = [...keep, ...got];
      if ((keep.length + got.length) && p.activateOnPhotos) {
        set.active = true;
        unset.activateOnPhotos = "";
      }
      await Product.updateOne({ _id: p._id }, { $set: set, ...(Object.keys(unset).length ? { $unset: unset } : {}) });
      if (fresh && got.length) await Promise.all((p.images ?? []).map(deleteStoredFile));
    })
  );
  const remaining = await Product.countDocuments({ seller, "pendingImages.0": { $exists: true } });
  return { processed: products.length, saved, failed, remaining };
}

/**
 * Queue the owner's failed photo links again.
 * @returns {Promise<number>} products queued
 */
export async function retryImportPhotos(owner) {
  const sid = sellerOf(owner);
  await connectDB();
  const a = await Product.updateMany({ seller: sid, "failedImages.0": { $exists: true } }, [
    { $set: { pendingImages: { $concatArrays: [{ $ifNull: ["$pendingImages", []] }, "$failedImages"] }, failedImages: [] } },
    { $unset: "imageError" },
  ], { updatePipeline: true });
  // Products imported before failures were recorded: fewer photos than the
  // sheet listed and nothing queued. Download the whole set again (replaces).
  const b = await Product.updateMany(
    {
      seller: sid,
      "importImages.0": { $exists: true },
      "pendingImages.0": { $exists: false },
      "failedImages.0": { $exists: false },
      $expr: { $lt: [{ $size: { $ifNull: ["$images", []] } }, { $min: [{ $size: { $ifNull: ["$importImages", []] } }, MAX_PHOTOS] }] },
    },
    [{ $set: { pendingImages: "$importImages" } }],
    { updatePipeline: true }
  );
  return a.modifiedCount + b.modifiedCount;
}
