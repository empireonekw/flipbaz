import "server-only";
import { DropProduct, Product } from "@/lib/models";
import { deleteStoredFile, parseUploadUrl, readUpload } from "@/lib/storage";

/**
 * Photos an admin fetched from a link but hasn't saved with a product yet.
 * They are already on disk; the ones never saved are deleted after a day.
 * (Kept in memory: after a restart a few unused files may stay behind.)
 * @type {Map<string, number>} stored URL → when it was fetched
 */
const waiting = (globalThis.__flipbazNewPhotos ??= new Map());
const KEEP_MS = 24 * 60 * 60 * 1000;

const inUse = async (url) => Boolean((await Product.exists({ images: url })) || (await DropProduct.exists({ images: url })));

/** Remember fetched photos, and delete old ones nobody saved. Needs a DB connection. */
export async function rememberNewPhotos(urls) {
  const now = Date.now();
  for (const [url, at] of waiting) {
    if (now - at < KEEP_MS) continue;
    waiting.delete(url);
    if (!(await inUse(url))) await deleteStoredFile(url);
  }
  for (const url of urls) waiting.set(url, now);
}

/**
 * Which of these URLs are fetched photos this product may take? Only files that
 * exist in the right folder and belong to no product, so deleting one product's
 * photo can never break another's.
 * @param {string[]} urls
 * @param {"products"|"dropship"} folder
 * @returns {Promise<string[]>}
 */
export async function usableNewPhotos(urls, folder) {
  const ok = [];
  for (const url of new Set(urls)) {
    const file = parseUploadUrl(url);
    if (file?.folder !== folder || (await inUse(url)) || !(await readUpload(folder, file.name))) continue;
    ok.push(url);
  }
  return ok;
}

/** These photos are saved with a product now. */
export function newPhotosSaved(urls) {
  for (const url of urls) waiting.delete(url);
}
