"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireSeller } from "@/lib/auth/dal";
import { AdminError } from "@/lib/admin/common";
import { saveProduct, toggleProductActive } from "@/lib/admin/products";
import { updateOrder } from "@/lib/admin/orders";
import { getSellerProduct } from "@/lib/seller";
import { markAllNotificationsRead } from "@/lib/notifications";
import { slugify } from "@/lib/format";
import { UploadError } from "@/lib/storage";
import { orderUpdateSchema, productSchema } from "@/lib/validators/admin";
import { fieldErrors, formToObject } from "@/lib/validators/common";
import { LIMITS } from "@/lib/security/config";
import { checkLimit } from "@/lib/security/guard";
import { GENERIC_ERROR, logError } from "@/lib/security/log";

/**
 * Server Actions for SELLER accounts. Each one checks the role itself
 * (requireSeller) and only ever changes the seller's own products/orders:
 * the lib functions are called with `sellerId`, which they enforce.
 */

const userError = (err) => err instanceof AdminError || err instanceof UploadError;

/** Short random code, e.g. "7K2QX9". */
const code = (n = 6) => randomBytes(n).toString("base64url").replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, n).padEnd(n, "X");

/** Pages that list products and must refresh after a change. */
function refreshProducts(id) {
  revalidatePath("/seller", "layout");
  if (id) revalidatePath(`/seller/products/${id}`);
  revalidatePath("/catalog");
  revalidatePath("/dashboard/catalog");
}

/**
 * Add or edit one of the seller's products. Sellers don't pick the URL slug,
 * and the SKU is optional: both are generated (with a random part, so two
 * sellers' "Leather wallet" never clash). Goes live immediately when
 * "show it to buyers" is ticked.
 * @param {Object} _prev
 * @param {FormData} formData
 */
export async function saveSellerProductAction(_prev, formData) {
  const seller = await requireSeller("/seller/products");
  const raw = formToObject(formData);
  const limited = checkLimit("seller-product", seller.id, LIMITS.listingSave);
  if (limited) return { error: limited.message, values: raw };

  const id = raw.id ? String(raw.id) : "";
  const existing = id ? await getSellerProduct(seller.id, id) : null;
  if (id && !existing) return { error: "Product not found.", values: raw };

  const input = {
    ...raw,
    slug: existing?.slug ?? `${slugify(String(raw.title ?? "")).slice(0, 60) || "product"}-${code(4).toLowerCase()}`,
    sku: String(raw.sku ?? "").trim() || existing?.sku || `S-${code(6)}`,
  };
  const parsed = productSchema.safeParse(input);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values: raw };

  let keepImages = [];
  try {
    keepImages = JSON.parse(raw.keepImages || "[]");
    if (!Array.isArray(keepImages)) keepImages = [];
  } catch {
    keepImages = [];
  }

  let savedId;
  try {
    savedId = await saveProduct({
      id: id || undefined,
      data: parsed.data,
      keepImages: keepImages.map(String),
      newFiles: formData.getAll("newImages"),
      sellerId: seller.id,
    });
  } catch (err) {
    if (userError(err)) return { error: err.message, values: raw };
    logError("seller-save-product", err);
    return { error: "Something went wrong while saving. Please try again.", values: raw };
  }
  refreshProducts(savedId);
  redirect(`/seller/products/${savedId}?saved=1`);
}

/** Show / hide one of the seller's products in the catalog. */
export async function toggleSellerProductAction(_prev, formData) {
  const seller = await requireSeller("/seller/products");
  const id = String(formData.get("id") ?? "");
  try {
    await toggleProductActive(id, seller.id);
  } catch (err) {
    if (err instanceof AdminError) return { error: err.message };
    logError("seller-toggle-product", err);
    return { error: GENERIC_ERROR };
  }
  refreshProducts(id);
  return { ok: "Updated" };
}

/**
 * Move one of the seller's orders forward (preparing → packed → shipped →
 * delivered) with courier + tracking. Same rules as admins, minus cancelling.
 * @param {Object} _prev
 * @param {FormData} formData
 */
export async function updateSellerOrderAction(_prev, formData) {
  const seller = await requireSeller("/seller/orders");
  const raw = formToObject(formData);
  const parsed = orderUpdateSchema.safeParse(raw);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values: raw };
  if (parsed.data.status === "CANCELLED") return { error: "To cancel an order, please contact Flip Baz support.", values: raw };

  const limited = checkLimit("seller-order", seller.id, LIMITS.orderPlace);
  if (limited) return { error: limited.message, values: raw };

  try {
    await updateOrder({ ...parsed.data, sellerId: seller.id });
  } catch (err) {
    if (err instanceof AdminError) return { error: err.message, values: raw };
    logError("seller-order-update", err);
    return { error: GENERIC_ERROR, values: raw };
  }
  revalidatePath("/seller", "layout");
  return { ok: "Order updated. The buyer can see it now." };
}

/** Mark every update as read. */
export async function markSellerUpdatesReadAction() {
  const seller = await requireSeller("/seller/updates");
  if (checkLimit("dashtoggle", seller.id, LIMITS.dashboardToggle)) return { ok: false };
  await markAllNotificationsRead(seller.id);
  revalidatePath("/seller", "layout");
  return { ok: "Done" };
}
