import { readFile } from "node:fs/promises";
import path from "node:path";
import { zipSync } from "fflate";
import { connectDB } from "@/lib/db";
import { LIVE_PRODUCT, Product } from "@/lib/models";
import { getMemberAccess } from "@/lib/membership";
import { LIMITS } from "@/lib/security/config";
import { hit } from "@/lib/security/limiter";
import { parseUploadUrl, readUpload } from "@/lib/storage";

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

/**
 * GET /api/listing-images/[slug]
 * Zip of a product's listing photos. Active members and admins only.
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
  const product = await Product.findOne({ slug, ...LIVE_PRODUCT }).select("slug images").lean();
  if (!product) return Response.json({ error: "Product not found." }, { status: 404 });

  const images = await Promise.all((product.images ?? []).map(loadImage));

  const files = {};
  let total = 0;
  images.forEach((img, i) => {
    if (!img || total + img.bytes.length > MAX_TOTAL_BYTES) return;
    total += img.bytes.length;
    files[`${product.slug}-${i + 1}${img.ext}`] = img.bytes;
  });
  if (!Object.keys(files).length) {
    return Response.json({ error: "This product has no images yet." }, { status: 404 });
  }

  // Photos are already compressed, so store them without re-compressing.
  const zip = zipSync(files, { level: 0 });
  return new Response(zip, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${product.slug}-images.zip"`,
      "Cache-Control": "private, no-store",
    },
  });
}
