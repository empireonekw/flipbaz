"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/dal";
import { checkAdminPassword } from "@/lib/auth/admin-password";
import { AdminError } from "@/lib/admin/common";
import { deleteProduct, deleteProducts, saveProduct, toggleProductActive } from "@/lib/admin/products";
import { UploadError } from "@/lib/storage";
import { MAX_BULK_DELETE, productSchema } from "@/lib/validators/admin";
import { parseShipping } from "@/lib/validators/shipping";
import { fieldErrors, formToObject } from "@/lib/validators/common";
import { GENERIC_ERROR, logError } from "@/lib/security/log";

const userError = (err) => err instanceof AdminError || err instanceof UploadError;

/** Pages that show products and must refresh after a change. */
function refreshCatalog(id) {
  revalidatePath("/admin/products");
  if (id) revalidatePath(`/admin/products/${id}`);
  revalidatePath("/catalog");
  revalidatePath("/");
}

/**
 * Create or update a product with its photos.
 * @param {Object} _prev
 * @param {FormData} formData
 */
export async function saveProductAction(_prev, formData) {
  await requireAdmin();
  const raw = formToObject(formData);
  const parsed = productSchema.safeParse(raw);
  const ship = parseShipping(formData);
  if (!parsed.success || ship.errors) return { errors: { ...(parsed.error && fieldErrors(parsed.error)), ...ship.errors }, values: raw };

  let keepImages = [];
  try {
    keepImages = JSON.parse(raw.keepImages || "[]");
    if (!Array.isArray(keepImages)) keepImages = [];
  } catch {
    keepImages = [];
  }

  let id;
  try {
    id = await saveProduct({
      id: raw.id || undefined,
      data: parsed.data,
      shipping: ship.rule,
      keepImages: keepImages.map(String),
      newFiles: formData.getAll("newImages"),
    });
  } catch (err) {
    if (userError(err)) return { error: err.message, values: raw };
    logError("save-product", err);
    return { error: "Something went wrong while saving. Please try again.", values: raw };
  }
  refreshCatalog(id);
  redirect(`/admin/products/${id}?saved=1`);
}

/** Toggle active/hidden. */
export async function toggleProductAction(_prev, formData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  try {
    await toggleProductActive(id);
  } catch (err) {
    if (err instanceof AdminError) return { error: err.message };
    logError("admin-action", err);
    return { error: GENERIC_ERROR };
  }
  refreshCatalog(id);
  return { ok: "Updated" };
}

/**
 * Delete the ticked products (fields: ids, and the admin's own `password`).
 * @returns {Promise<{ ok?: string, error?: string }>}
 */
export async function deleteProductsAction(_prev, formData) {
  const admin = await requireAdmin();
  const ids = [...new Set(formData.getAll("ids").map(String))];
  if (!ids.length) return { error: "Tick at least one product." };
  if (ids.length > MAX_BULK_DELETE) return { error: `Delete up to ${MAX_BULK_DELETE} products at a time.` };
  let res;
  try {
    const wrong = await checkAdminPassword(admin.id, String(formData.get("password") ?? "").slice(0, 200));
    if (wrong) return { error: wrong };
    res = await deleteProducts(ids);
  } catch (err) {
    if (err instanceof AdminError) return { error: err.message };
    logError("delete-products", err);
    return { error: GENERIC_ERROR };
  }
  refreshCatalog();
  const count = (n) => `${n} product${n === 1 ? "" : "s"}`;
  return {
    ok: [res.deleted || !res.hidden ? `${count(res.deleted)} deleted.` : "", res.hidden ? `${count(res.hidden)} hidden instead, because ${res.hidden === 1 ? "it was" : "they were"} already ordered.` : ""]
      .filter(Boolean)
      .join(" "),
  };
}

/** Delete a never-ordered product, then go back to the list. */
export async function deleteProductAction(_prev, formData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  try {
    await deleteProduct(id);
  } catch (err) {
    if (err instanceof AdminError) return { error: err.message };
    logError("admin-action", err);
    return { error: GENERIC_ERROR };
  }
  refreshCatalog();
  redirect("/admin/products?deleted=1");
}
