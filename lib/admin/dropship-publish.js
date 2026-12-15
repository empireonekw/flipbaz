import "server-only";
import { connectDB } from "@/lib/db";
import { Category, DropProduct, Order, Product, Setting } from "@/lib/models";
import { slugify } from "@/lib/format";
import { copyStoredFile, deleteStoredFile } from "@/lib/storage";
import { getUsdRate } from "@/lib/settings";

/**
 * Keeps Admin → Instagram Dropshipping in step with the members' inventory.
 *
 * A dropship product that is LIVE gets a normal Flip Baz `Product`
 * (seller null, linked both ways), so paid members see it in Inventory and
 * order it like anything else. Prices in dollars become rupees at the saved
 * dollar rate. Hiding it hides the Product; deleting it deletes the Product
 * (or, if it was ever ordered, only hides it so order history keeps working).
 *
 * Not published (reason saved in `publishError`, shown in admin): no photo,
 * no price, or a protected luxury-brand name in the name or brand.
 */

/** Brand names Flip Baz does not publish (copies of these can't be resold). */
const PROTECTED_BRANDS = [
  ["Chanel", /\bchanel\b/i],
  ["Gucci", /\bgucci\b/i],
  ["Hermès", /\bherm[eè]s\b/i],
  ["Dior", /\bdior\b/i],
  ["Louis Vuitton", /\blouis\s*vuitton\b|\blv\b/i],
  ["Saint Laurent", /\bysl\b|\bsaint\s*laurent\b/i],
  ["Bottega Veneta", /\bbottega\b/i],
  ["Prada", /\bprada\b/i],
  ["Miu Miu", /\bmiu\s*miu\b/i],
  ["Loewe", /\bloewe\b/i],
  ["Goyard", /\bgoyard\b/i],
  ["Celine", /\bc[eé]line\b/i],
  ["Fendi", /\bfendi\b/i],
  ["Balenciaga", /\bbalenciaga\b/i],
  ["Valentino", /\bvalentino\b/i],
  ["Burberry", /\bburberry\b/i],
  ["Bvlgari", /\bbvlgari\b|\bbulgari\b/i],
  ["Loro Piana", /\bloro\s*piana\b/i],
  ["Jacquemus", /\bjacquemus\b/i],
  ["Dolce & Gabbana", /\bd\s*&\s*g\b|\bdolce\b/i],
  ["Stella McCartney", /\bstella\s*mccartney\b/i],
  ["Ferragamo", /\bferragamo\b/i],
  ["Alaïa", /\bala[iï]a\b/i],
  ["The Row", /\bthe\s*row\b/i],
  ["Rolex", /\brolex\b/i],
  ["Cartier", /\bcartier\b/i],
  ["Versace", /\bversace\b/i],
  ["Givenchy", /\bgivenchy\b/i],
  ["Moncler", /\bmoncler\b/i],
];

/** The protected brand a product names, if any. */
export function protectedBrand(p) {
  const text = `${p.title ?? ""} ${p.brand ?? ""}`;
  return PROTECTED_BRANDS.find(([, rx]) => rx.test(text))?.[0] ?? null;
}

/** The inventory category for published dropship products (created once). */
async function dropshipCategory() {
  const s = await Setting.findOne({ key: "dropshipCategory" }).lean();
  if (s?.value && (await Category.exists({ _id: s.value }))) return s.value;
  let cat = await Category.findOne({ slug: "trending-picks" }).select("_id").lean();
  if (!cat) cat = await Category.create({ name: "Trending picks", slug: "trending-picks" });
  await Setting.updateOne({ key: "dropshipCategory" }, { $set: { value: cat._id } }, { upsert: true });
  return cat._id;
}

const toRupees = (amount, currency, rate) => (currency === "PKR" ? Math.round(amount) : Math.round(amount * rate));

/** A free slug based on the title and code. */
async function freeSlug(d, ownId) {
  const base = slugify(`${d.title} ${d.code}`) || slugify(d.code) || `item-${String(d._id).slice(-6)}`;
  for (let i = 0; i < 20; i++) {
    const slug = i ? `${base}-${i + 1}` : base;
    if (!(await Product.exists({ slug, _id: { $ne: ownId } }))) return slug;
  }
  return `${base}-${String(d._id).slice(-6)}`;
}

/** Hide (or delete, if never ordered) the inventory product linked to `d`. */
async function unpublish(d, { remove = false } = {}) {
  if (!d.product) return;
  const prod = await Product.findById(d.product).select("images").lean();
  if (!prod) return;
  const ordered = await Order.exists({ "items.product": prod._id });
  if (remove && !ordered) {
    await Product.deleteOne({ _id: prod._id });
    await Promise.all((prod.images ?? []).map(deleteStoredFile));
  } else {
    await Product.updateOne({ _id: prod._id }, { $set: { active: false } });
  }
}

/**
 * Bring the inventory up to date for these dropship products.
 * @param {Array<string|import("mongoose").Types.ObjectId>} [ids]  omit for all
 * @returns {Promise<{ published: number, hidden: number, blocked: number }>}
 */
export async function syncDropToInventory(ids) {
  await connectDB();
  const where = ids ? { _id: { $in: ids } } : {};
  const docs = await DropProduct.find(where).lean();
  if (!docs.length) return { published: 0, hidden: 0, blocked: 0 };
  const rate = await getUsdRate();
  let categoryId = null;
  let published = 0;
  let hidden = 0;
  let blocked = 0;

  for (const d of docs) {
    const reason = !d.live
      ? null
      : protectedBrand(d)
        ? `Has a protected brand name (${protectedBrand(d)}), so it isn't shown to buyers.`
        : !d.images?.length
          ? "Needs a photo before it can show in the inventory."
          : !(d.price > 0)
            ? "Needs a price above 0."
            : null;

    if (!d.live || reason) {
      await unpublish(d);
      if (reason) blocked += 1;
      else hidden += 1;
      if ((d.publishError ?? "") !== (reason ?? "")) {
        await DropProduct.updateOne({ _id: d._id }, reason ? { $set: { publishError: reason } } : { $unset: { publishError: "" } });
      }
      continue;
    }

    categoryId ??= await dropshipCategory();
    let prod = d.product ? await Product.findById(d.product) : null;

    // SKU must be unique across the whole inventory.
    const sku = d.code.toUpperCase();
    const skuClash = await Product.findOne({ sku, _id: { $ne: prod?._id } }).select("_id").lean();
    if (skuClash) {
      await DropProduct.updateOne({ _id: d._id }, { $set: { publishError: `Code ${sku} is already used by a product in Admin → Products. Change the code.` } });
      blocked += 1;
      continue;
    }

    // Photos: copy them into the products folder (so deleting either side never breaks the other).
    let images = prod?.images ?? [];
    let publishedFrom = d.publishedFrom ?? [];
    if (!prod || publishedFrom.join(" ") !== d.images.join(" ")) {
      const copies = (await Promise.all(d.images.map((u) => copyStoredFile(u, "products")))).filter(Boolean);
      if (!copies.length) {
        await DropProduct.updateOne({ _id: d._id }, { $set: { publishError: "Its photos couldn't be copied. Upload them again." } });
        blocked += 1;
        continue;
      }
      const old = images;
      images = copies;
      publishedFrom = d.images;
      await Promise.all(old.map(deleteStoredFile));
    }

    const cost = toRupees(d.price, d.currency, rate);
    const compare = d.comparePrice ? toRupees(d.comparePrice, d.currency, rate) : 0;
    const fields = {
      title: d.title.slice(0, 120),
      description: (d.description || d.title).slice(0, 4000),
      category: prod?.category ?? categoryId,
      images,
      sku,
      costPrice: cost,
      suggestedRetailPrice: compare > cost ? compare : Math.round(cost * 1.4),
      dimensions: (d.size || "").slice(0, 80) || undefined,
      active: true,
      seller: null,
      reviewStatus: "APPROVED",
      dropProduct: d._id,
    };
    if (!prod) {
      prod = new Product({ ...fields, slug: await freeSlug(d) });
    } else {
      prod.set(fields);
    }
    await prod.save();
    await DropProduct.updateOne({ _id: d._id }, { $set: { product: prod._id, publishedFrom }, $unset: { publishError: "" } });
    published += 1;
  }
  return { published, hidden, blocked };
}

/**
 * Before deleting dropship products: remove (or hide, if ordered) their
 * inventory products.
 * @param {Array<Object>} docs  lean DropProduct docs with `product`
 */
export async function unpublishDeleted(docs) {
  await connectDB();
  for (const d of docs) await unpublish(d, { remove: true });
}
