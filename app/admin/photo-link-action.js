"use server";

import { requireAdmin } from "@/lib/auth/dal";
import { MAX_PRODUCT_IMAGES } from "@/lib/admin/products";
import { fetchPhotoLink } from "@/lib/admin/photo-links";
import { UploadError } from "@/lib/storage";
import { GENERIC_ERROR, logError } from "@/lib/security/log";

/**
 * Download the photo(s) behind one link for the product form. The form calls
 * it once per link, so each request stays short.
 * @param {"products"|"dropship"} folder
 * @param {string} link
 * @param {number} room  how many more photos the product can take
 * @returns {Promise<{ photos?: string[], error?: string }>}
 */
export async function fetchPhotoLinkAction(folder, link, room) {
  await requireAdmin();
  const max = Math.min(MAX_PRODUCT_IMAGES, Math.floor(Number(room)));
  if (!["products", "dropship"].includes(folder) || typeof link !== "string" || link.length > 2000 || !(max > 0)) return { error: GENERIC_ERROR };
  try {
    return { photos: await fetchPhotoLink(link.trim(), { folder, max }) };
  } catch (err) {
    if (err instanceof UploadError) return { error: err.message };
    logError("photo-link", err);
    return { error: GENERIC_ERROR };
  }
}
