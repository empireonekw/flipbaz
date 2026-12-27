import "server-only";
import { connection } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Category, LIVE_PRODUCT, Plan, Product } from "@/lib/models";
import { serialize } from "@/lib/serialize";
import { estimateProfit } from "@/lib/pricing";
import { CATEGORY_SHIPPING_FIELDS, estimateShippingFee, shippingOf } from "@/lib/shipping";
import { getShippingFees } from "@/lib/settings";
import { shopShippingFor } from "@/lib/shipping-rules";

/**
 * Member-aware catalog queries.
 *
 * SECURITY: the catalog is locked until a plan is active. Non-members (guests,
 * buyers without a plan, pending or expired members) only ever get a TEASER:
 * title, slug, category and ONE photo. Descriptions, options, SKUs, prices and
 * profit are left out by the MongoDB projection itself and stripped again in
 * `shapeProduct`, so none of it leaves the database for them. Searching,
 * filtering and paging the catalog is members-only (`listProducts` refuses).
 *
 * Each loader calls `connection()` first so it always runs at request time
 * (never during `next build`), which keeps builds independent of the database.
 */

const TEASER_FIELDS = "title slug category images createdAt";
const MEMBER_FIELDS = "title slug description category images sku sizes colors processingDays material dimensions weightKg createdAt costPrice suggestedRetailPrice";

export const PAGE_SIZE = 12;

/** Sort options. Price sorts are only honoured for members. */
export const SORTS = {
  newest: { label: "Newest", sort: { createdAt: -1 }, memberOnly: false },
  name: { label: "Name (A–Z)", sort: { title: 1 }, memberOnly: false },
  "price-asc": { label: "Price: low to high", sort: { costPrice: 1 }, memberOnly: true },
  "price-desc": { label: "Price: high to low", sort: { costPrice: -1 }, memberOnly: true },
  profit: { label: "Highest profit", sort: null, memberOnly: true },
};

/**
 * Shape a lean product for the client, adding profit for members only.
 * @param {Object} p lean product
 * @param {boolean} isMember
 * @param {{ fees: Record<string, number>, shops: Map<string, Object> }} [ctx]  from `shippingContext`;
 *   adds `ship` (the shipping rule that counts, or null) and a profit estimate after shipping
 */
function shapeProduct(p, isMember, ctx) {
  const out = serialize(p);
  if (isMember) {
    if (ctx) {
      out.ship = shippingOf(p, ctx.shops.get(String(p.seller?._id ?? p.seller)));
      out.profit = estimateProfit(p, estimateShippingFee(out.ship, ctx.fees));
    }
    delete out.shipping;
    return out;
  }
  // Belt and braces: allow-list the teaser even if a caller passed a wider projection.
  return {
    _id: out._id,
    title: out.title,
    slug: out.slug,
    category: out.category && typeof out.category === "object" ? { _id: out.category._id, name: out.category.name, slug: out.category.slug } : null,
    images: out.images?.length ? [out.images[0]] : [],
    locked: true,
  };
}

/** What `shapeProduct` needs to work out shipping (products selected with `seller shipping`). */
async function shippingContext(items) {
  const [fees, shops] = await Promise.all([getShippingFees(), shopShippingFor(items.map((p) => p?.seller?._id ?? p?.seller))]);
  return { fees, shops };
}

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * All categories, in display order.
 * @returns {Promise<Object[]>}
 */
export async function listCategories() {
  await connection();
  await connectDB();
  const cats = await Category.find().sort({ sortOrder: 1, name: 1 }).lean();
  return serialize(cats);
}

/**
 * Paginated, filtered catalog listing.
 * @param {Object} params
 * @param {string} [params.category] category slug
 * @param {string} [params.q]        search text
 * @param {string} [params.sort]     key of SORTS
 * @param {number} [params.page]     1-based
 * @param {{ isMember: boolean }} access
 * @returns {Promise<{ items: Object[], total: number, page: number, pages: number, sort: string }>}
 */
export async function listProducts({ category, q, sort, page = 1 } = {}, { isMember }) {
  if (!isMember) throw new Error("listProducts requires an active membership");
  await connection();
  await connectDB();

  const filter = { ...LIVE_PRODUCT };
  if (category) {
    const cat = await Category.findOne({ slug: category }).select("_id").lean();
    if (!cat) return { items: [], total: 0, page: 1, pages: 0, sort: "newest" };
    filter.category = cat._id;
  }

  const sortKey = SORTS[sort] && (!SORTS[sort].memberOnly || isMember) ? sort : "newest";
  const fields = MEMBER_FIELDS;
  const search = (q ?? "").trim().slice(0, 80);
  const pageNum = Math.max(1, Math.floor(Number(page)) || 1);

  // Full-text search first; fall back to a prefix/substring title match so
  // partial words like "glov" still find something.
  let textFilter = null;
  if (search) {
    const textCount = await Product.countDocuments({ ...filter, $text: { $search: search } });
    textFilter = textCount > 0
      ? { $text: { $search: search } }
      : { title: { $regex: escapeRegex(search), $options: "i" } };
  }
  const where = { ...filter, ...(textFilter ?? {}) };
  const total = await Product.countDocuments(where);
  const pages = Math.ceil(total / PAGE_SIZE);
  const skip = (Math.min(pageNum, Math.max(pages, 1)) - 1) * PAGE_SIZE;

  let items;
  if (sortKey === "profit") {
    items = await Product.aggregate([
      { $match: where },
      { $addFields: { _profit: { $subtract: ["$suggestedRetailPrice", "$costPrice"] } } },
      { $sort: { _profit: -1, _id: 1 } },
      { $skip: skip },
      { $limit: PAGE_SIZE },
      { $project: Object.fromEntries(fields.split(" ").map((f) => [f, 1])) },
    ]);
  } else {
    const sortSpec = where.$text && sortKey === "newest"
      ? { score: { $meta: "textScore" }, createdAt: -1 }
      : { ...SORTS[sortKey].sort, _id: 1 };
    items = await Product.find(where).select(fields).sort(sortSpec).skip(skip).limit(PAGE_SIZE).lean();
  }

  return {
    items: items.map((p) => shapeProduct(p, isMember)),
    total,
    page: Math.min(pageNum, Math.max(pages, 1)),
    pages,
    sort: sortKey,
  };
}

/**
 * One active product with its category.
 * @param {string} slug
 * @param {{ isMember: boolean }} access
 * @returns {Promise<Object|null>}
 */
export async function getProductBySlug(slug, { isMember }) {
  await connection();
  await connectDB();
  if (typeof slug !== "string" || slug.length > 120) return null;
  const q = Product.findOne({ slug, ...LIVE_PRODUCT })
    .select(isMember ? `${MEMBER_FIELDS} seller shipping` : TEASER_FIELDS)
    .populate("category", `name slug ${CATEGORY_SHIPPING_FIELDS}`);
  // Members see who ships a SELLER's product (shop name + city only, never contact details).
  if (isMember) q.populate("seller", "storeName city");
  const p = await q.lean();
  return p ? shapeProduct(p, isMember, isMember ? await shippingContext([p]) : undefined) : null;
}

/**
 * Products from the same category ("more like this"), member-aware.
 * @param {string} categoryId
 * @param {string} excludeId
 * @param {{ isMember: boolean }} access
 * @param {number} [limit]
 */
export async function getRelatedProducts(categoryId, excludeId, { isMember }, limit = 4) {
  await connection();
  if (!isMember || !mongoose.isValidObjectId(categoryId)) return [];
  await connectDB();
  const items = await Product.find({ ...LIVE_PRODUCT, category: categoryId, _id: { $ne: excludeId } })
    .select(isMember ? MEMBER_FIELDS : TEASER_FIELDS)
    .limit(limit)
    .lean();
  return items.map((p) => shapeProduct(p, isMember));
}

/**
 * Active products by id, member-aware, in the order given.
 * @param {string[]} ids
 * @param {{ isMember: boolean }} access
 * @returns {Promise<Object[]>}
 */
export async function getProductsByIds(ids, { isMember }) {
  await connection();
  await connectDB();
  const valid = ids.filter((id) => mongoose.isValidObjectId(id));
  if (!valid.length) return [];
  const items = await Product.find({ _id: { $in: valid }, ...LIVE_PRODUCT })
    .select(isMember ? `${MEMBER_FIELDS} seller shipping` : TEASER_FIELDS)
    .populate("category", `name slug ${CATEGORY_SHIPPING_FIELDS}`)
    .lean();
  const ctx = isMember ? await shippingContext(items) : undefined;
  const byId = new Map(items.map((p) => [String(p._id), p]));
  return valid.map((id) => byId.get(String(id))).filter(Boolean).map((p) => shapeProduct(p, isMember, ctx));
}

/**
 * A spread of products for the landing page preview, member-aware.
 * @param {{ isMember: boolean }} access
 * @param {number} [limit]
 */
/**
 * The showcase line-up (home page "first look" and the locked inventory
 * teaser): Flip Baz's own leather goods, one per category in this order. Each
 * slot uses the category's oldest product with a photo, so the picks stay the
 * same; if a category is missing, the title words are tried instead.
 */
const SHOWCASE = [
  ["leather-jackets", /\bjacket/i],
  ["leather-belts", /\bbelt/i],
  ["hair-on-jackets", /\bjacket/i],
  ["leather-vests", /\bvest/i],
  ["hair-on-belts", /\bbelt/i],
  ["leather-top-hat", /\bhat\b/i],
  ["handmade-footballs", /\bfootball/i],
  ["leather-gloves", /\bglove/i],
];

export async function getPreviewProducts({ isMember }, limit = 8) {
  await connection();
  await connectDB();
  // Own catalogue only: never Instagram Dropshipping items, always with a photo.
  const base = { ...LIVE_PRODUCT, seller: null, dropProduct: { $exists: false }, "images.0": { $exists: true } };
  const fields = isMember ? MEMBER_FIELDS : TEASER_FIELDS;
  const cats = await Category.find({ slug: { $in: SHOWCASE.map(([slug]) => slug) } }).select("slug").lean();
  const catId = new Map(cats.map((c) => [c.slug, c._id]));

  const picked = [];
  const used = [];
  for (const [slug, words] of SHOWCASE) {
    if (picked.length >= limit) break;
    const where = { ...base, _id: { $nin: used } };
    let p = catId.has(slug) ? await Product.findOne({ ...where, category: catId.get(slug) }).select(fields).populate("category", `name slug ${CATEGORY_SHIPPING_FIELDS}`).sort({ createdAt: 1 }).lean() : null;
    if (!p) p = await Product.findOne({ ...where, title: words }).select(fields).populate("category", `name slug ${CATEGORY_SHIPPING_FIELDS}`).sort({ createdAt: 1 }).lean();
    if (p) {
      picked.push(p);
      used.push(p._id);
    }
  }
  if (picked.length < limit) {
    const more = await Product.find({ ...base, _id: { $nin: used } })
      .select(fields)
      .populate("category", `name slug ${CATEGORY_SHIPPING_FIELDS}`)
      .sort({ createdAt: 1 })
      .limit(limit - picked.length)
      .lean();
    picked.push(...more);
  }
  return picked.map((p) => shapeProduct(p, isMember));
}

/**
 * How many products are live (shown on the lock screen). Not member-only.
 * @returns {Promise<number>}
 */
export async function countActiveProducts() {
  await connection();
  await connectDB();
  return Product.countDocuments(LIVE_PRODUCT);
}

/**
 * Active membership plans, shortest first. Plan prices are public.
 * @returns {Promise<Object[]>}
 */
export async function getActivePlans() {
  await connection();
  await connectDB();
  const plans = await Plan.find({ active: true }).sort({ months: 1 }).lean();
  return serialize(plans);
}

/**
 * Products a member can order, with what the order form needs.
 * MEMBER-ONLY: includes costPrice. Callers must check access first; this
 * function refuses to run for non-members as a second line of defence.
 * @param {{ isMember: boolean }} access
 * @returns {Promise<Object[]>}
 */
export async function getOrderableProducts({ isMember }) {
  if (!isMember) throw new Error("getOrderableProducts requires an active membership");
  await connection();
  await connectDB();
  const items = await Product.find({ ...LIVE_PRODUCT })
    .select("title slug sku images costPrice sizes colors processingDays category seller shipping")
    .populate("category", `name sortOrder ${CATEGORY_SHIPPING_FIELDS}`)
    .sort({ title: 1 })
    .lean();
  const { shops } = await shippingContext(items);
  return items.map(({ shipping, seller, category, ...p }) => ({
    ...serialize(p),
    category: category ? { name: category.name } : null,
    ship: shippingOf({ shipping, category }, shops.get(String(seller))),
  }));
}
