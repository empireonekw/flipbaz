import { readFile } from "node:fs/promises";
import path from "node:path";
import { strToU8, zipSync } from "fflate";
import { connectDB } from "@/lib/db";
import { LIVE_PRODUCT, Product } from "@/lib/models";
import { getMemberAccess } from "@/lib/membership";
import { LIMITS } from "@/lib/security/config";
import { hit } from "@/lib/security/limiter";
import { parseUploadUrl, readUpload } from "@/lib/storage";
import { buildListingText } from "@/lib/listing";
import { estimateProfit } from "@/lib/pricing";
import { CATEGORY_SHIPPING_FIELDS, estimateShippingFee, shippingOf, shipsOnlyTo } from "@/lib/shipping";
import { getShippingFees } from "@/lib/settings";
import { shopShippingFor } from "@/lib/shipping-rules";
import { formatPKR } from "@/lib/format";
import { siteConfig } from "@/lib/config";

/** Max total zip size we'll build in memory (25 MB). */
const MAX_TOTAL_BYTES = 25 * 1024 * 1024;

const EXT = /\.(svg|jpe?g|png|webp|gif)$/i;

/**
 * Load one listing photo. Uploaded photos (/uploads/…) are read straight from
 * storage and seeded ones (/seed/…) from /public, so the server never has to
 * download from its own public address (that fails behind nginx/HTTPS and
 * can trip the per-IP limits). Other https URLs (a CDN later) are fetched.
 * @param {string} url
 * @returns {Promise<{ bytes: Uint8Array, ext: string } | null>}
 */
async function loadImage(url) {
  if (typeof url !== "string") return null;
  const ext = (url.split("?")[0].match(EXT)?.[0] ?? ".jpg").toLowerCase();
  try {
    const upload = parseUploadUrl(url);
    if (upload) {
      const file = await readUpload(upload.folder, upload.name);
      return file ? { bytes: new Uint8Array(file.bytes), ext } : null;
    }
    if (url.startsWith("/")) {
      const publicDir = path.join(process.cwd(), "public");
      const target = path.normalize(path.join(publicDir, decodeURIComponent(url.split("?")[0])));
      if (!target.startsWith(publicDir + path.sep) || !EXT.test(target)) return null;
      return { bytes: new Uint8Array(await readFile(target)), ext };
    }
    if (url.startsWith("https://")) {
      const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(20_000) });
      if (!res.ok) return null;
      return { bytes: new Uint8Array(await res.arrayBuffer()), ext };
    }
  } catch {
    return null;
  }
  return null;
}

/** Everything about the product, for the member's own records. */
function detailsText(p, photoNames, fees) {
  const profit = estimateProfit(p, estimateShippingFee(p.ship, fees));
  const rows = [
    ["Title", p.title],
    ["SKU", p.sku],
    ["Category", p.category?.name],
    ["Your price (what you pay Flip Baz)", p.costPrice != null ? `${formatPKR(p.costPrice)} per unit` : ""],
    ["Suggested selling price", p.suggestedRetailPrice != null ? formatPKR(p.suggestedRetailPrice) : ""],
    ["Estimated profit", `${formatPKR(profit)} per unit (after ${formatPKR(estimateShippingFee(p.ship, fees))} shipping${shipsOnlyTo(p.ship) || p.ship?.shippingFee != null ? "" : " in Pakistan"})`],
    ["Sent from", p.ship?.shipsFrom],
    ["Ships to", shipsOnlyTo(p.ship) ? `Only ${shipsOnlyTo(p.ship)}` : "Pakistan and abroad"],
    ["Sizes", p.sizes?.join(", ")],
    ["Colours", p.colors?.join(", ")],
    ["Material", p.material],
    ["Dimensions", p.dimensions],
    ["Weight", p.weightKg ? `${p.weightKg} kg` : ""],
    ["Ships in", p.processingDays ? `${p.processingDays}–${p.processingDays + 2} working days` : ""],
    ["Product page", new URL(`/dashboard/catalog/${p.slug}`, siteConfig.url).toString()],
  ].filter(([, v]) => v);
  const width = Math.max(...rows.map(([k]) => k.length));
  return [
    p.title,
    "=".repeat(Math.min(60, p.title.length)),
    "",
    ...rows.map(([k, v]) => `${k.padEnd(width)}  ${v}`),
    "",
    "Description",
    "-----------",
    p.description,
    "",
    `Photos (${photoNames.length})`,
    "------",
    ...photoNames,
    "",
    "listing.txt has ready-to-paste text for your store (no Flip Baz prices).",
  ].join("\n");
}

/** One-row CSV with the same details (for spreadsheets / bulk uploads). */
function detailsCsv(p, photoNames, fees) {
  const cell = (v) => {
    const s = v == null ? "" : String(v);
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const head = ["Title", "SKU", "Category", "Description", "Your price (PKR)", "Suggested price (PKR)", "Estimated profit (PKR)", "Sizes", "Colours", "Material", "Dimensions", "Weight (kg)", "Ships in (days)", "Photos"];
  const row = [
    p.title,
    p.sku,
    p.category?.name,
    p.description,
    p.costPrice,
    p.suggestedRetailPrice,
    estimateProfit(p, estimateShippingFee(p.ship, fees)),
    p.sizes?.join(" | "),
    p.colors?.join(" | "),
    p.material,
    p.dimensions,
    p.weightKg,
    p.processingDays,
    photoNames.join(" | "),
  ];
  return `${head.map(cell).join(",")}\n${row.map(cell).join(",")}\n`;
}

/**
 * GET /api/listing-images/[slug]
 * Listing pack: the product's photos plus listing.txt (ready to paste),
 * product-details.txt and product.csv (all details, incl. prices). Active
 * members and admins only.
 */
export async function GET(request, { params }) {
  const { slug } = await params;
  if (typeof slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 120) {
    return Response.json({ error: "Product not found." }, { status: 404 });
  }
  const access = await getMemberAccess();
  if (!access.user) {
    return Response.json({ error: "Please log in." }, { status: 401 });
  }
  if (!access.isMember) {
    return Response.json({ error: "An active membership is required to download listing images." }, { status: 403 });
  }

  const limit = hit(`zip:${access.user.id}`, LIMITS.listingDownload);
  if (!limit.ok) {
    return Response.json(
      { error: "Too many downloads. Please wait a few minutes." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
    );
  }

  await connectDB();
  const product = await Product.findOne({ slug, ...LIVE_PRODUCT })
    .select("slug images title description sku sizes colors material dimensions weightKg processingDays costPrice suggestedRetailPrice category seller shipping")
    .populate("category", `name ${CATEGORY_SHIPPING_FIELDS}`)
    .lean();
  if (!product) return Response.json({ error: "Product not found." }, { status: 404 });
  const [fees, shops] = await Promise.all([getShippingFees(), shopShippingFor([product.seller])]);
  product.ship = shippingOf(product, shops.get(String(product.seller)));

  const images = await Promise.all((product.images ?? []).map(loadImage));

  const files = {};
  const photoNames = [];
  let total = 0;
  images.forEach((img, i) => {
    if (!img || total + img.bytes.length > MAX_TOTAL_BYTES) return;
    total += img.bytes.length;
    const name = `${product.slug}-${i + 1}${img.ext}`;
    files[name] = img.bytes;
    photoNames.push(name);
  });
  if (!photoNames.length) {
    return Response.json({ error: "This product has no images yet." }, { status: 404 });
  }

  // Text files next to the photos (UTF-8 with BOM and Windows line endings, so
  // Notepad and Excel show them correctly).
  const text = (s) => strToU8(`\uFEFF${s.replace(/\r?\n/g, "\r\n")}`);
  files["listing.txt"] = text(buildListingText(product));
  files["product-details.txt"] = text(detailsText(product, photoNames, fees));
  files["product.csv"] = text(detailsCsv(product, photoNames, fees));

  // Photos are already compressed, so store them without re-compressing.
  const zip = zipSync(files, { level: 0 });
  return new Response(zip, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${product.slug}-listing-pack.zip"`,
      "Cache-Control": "private, no-store",
    },
  });
}
