"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/dal";
import { AdminError } from "@/lib/admin/common";
import {
  bulkDropAction,
  bulkEditDrop,
  deleteDropProduct,
  fetchQueuedPhotos,
  fetchSheetCsv,
  importDropProducts,
  readProductCsv,
  retryFailedPhotos,
  saveDropProduct,
  toggleDropLive,
} from "@/lib/admin/dropship";
import { UploadError } from "@/lib/storage";
import { dropProductSchema } from "@/lib/validators/admin";
import { fieldErrors, formToObject } from "@/lib/validators/common";
import { GENERIC_ERROR, logError } from "@/lib/security/log";

const BASE = "/admin/dropshipping";
const userError = (err) => err instanceof AdminError || err instanceof UploadError;

/** Create or update a product with its photos. */
export async function saveDropProductAction(_prev, formData) {
  await requireAdmin();
  const raw = formToObject(formData);
  const parsed = dropProductSchema.safeParse(raw);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values: raw };

  let keepImages = [];
  try {
    keepImages = JSON.parse(raw.keepImages || "[]");
    if (!Array.isArray(keepImages)) keepImages = [];
  } catch {
    keepImages = [];
  }
  const data = { ...parsed.data };
  let id;
  try {
    id = await saveDropProduct({ id: raw.id || undefined, data, keepImages: keepImages.map(String), newFiles: formData.getAll("newImages") });
  } catch (err) {
    if (userError(err)) return { error: err.message, values: raw };
    logError("save-drop-product", err);
    return { error: "Something went wrong while saving. Please try again.", values: raw };
  }
  revalidatePath(BASE);
  redirect(`${BASE}/${id}?saved=1`);
}

/** Live ↔ hidden. */
export async function toggleDropLiveAction(_prev, formData) {
  await requireAdmin();
  try {
    const live = await toggleDropLive(String(formData.get("id") ?? ""));
    revalidatePath(BASE);
    return { ok: live ? "Live" : "Hidden" };
  } catch (err) {
    if (err instanceof AdminError) return { error: err.message };
    logError("admin-action", err);
    return { error: GENERIC_ERROR };
  }
}

/** Delete a product (from a list row it stays on the list). */
export async function deleteDropProductAction(_prev, formData) {
  await requireAdmin();
  try {
    await deleteDropProduct(String(formData.get("id") ?? ""));
  } catch (err) {
    if (err instanceof AdminError) return { error: err.message };
    logError("admin-action", err);
    return { error: GENERIC_ERROR };
  }
  revalidatePath(BASE);
  if (formData.get("from") === "list") return { ok: "Deleted" };
  redirect(`${BASE}?deleted=1`);
}

/**
 * Import from a Google Sheets link or an uploaded CSV file.
 * @returns {Promise<{ error?: string, result?: { added: number, updated: number, photosQueued: number, skipped: number, problems: string[] }, values?: Object }>}
 */
export async function importDropProductsAction(_prev, formData) {
  await requireAdmin();
  const link = String(formData.get("sheet") ?? "").trim().slice(0, 500);
  const file = formData.get("file");
  const currency = formData.get("currency") === "PKR" ? "PKR" : "USD";
  const live = formData.get("live") === "on";
  const values = { sheet: link, currency, live: live ? "on" : "" };
  try {
    let text;
    if (file && typeof file.text === "function" && file.size > 0) {
      if (file.size > 20 * 1024 * 1024) throw new AdminError("That file is too big (max 20 MB).");
      text = await file.text();
    } else if (link) {
      text = await fetchSheetCsv(link);
    } else {
      throw new AdminError("Paste a Google Sheets link or choose a CSV file.");
    }
    const { rows, problems } = readProductCsv(text);
    if (!rows.length) throw new AdminError(problems[0] ?? "No products found in the sheet.");
    const r = await importDropProducts(rows, { currency, live });
    revalidatePath(BASE);
    return { result: { ...r, skipped: problems.length, problems: problems.slice(0, 50) }, values };
  } catch (err) {
    if (err instanceof AdminError) return { error: err.message, values };
    logError("drop-import", err);
    return { error: "Something went wrong while importing. Please try again.", values };
  }
}

/** Download the next few queued photo links (called in a loop by the page). */
export async function fetchPhotosAction() {
  await requireAdmin();
  try {
    return await fetchQueuedPhotos(6);
  } catch (err) {
    logError("drop-photos", err);
    return { error: GENERIC_ERROR };
  }
}

/** Queue failed photo links again. */
export async function retryPhotosAction() {
  await requireAdmin();
  const n = await retryFailedPhotos();
  revalidatePath(BASE);
  return { ok: `${n} product${n === 1 ? "" : "s"} queued again` };
}

/**
 * Bulk: make live / hide / delete the ticked products, or (scope=all) every
 * product in the current tab + search.
 */
export async function bulkDropActionForm(_prev, formData) {
  await requireAdmin();
  const op = String(formData.get("op") ?? "");
  const all = formData.get("scope") === "all";
  try {
    const n = await bulkDropAction({
      op,
      all,
      ids: formData.getAll("ids").map(String),
      q: String(formData.get("q") ?? ""),
      status: String(formData.get("status") ?? ""),
    });
    revalidatePath(BASE);
    const verb = op === "live" ? "made live" : op === "hide" ? "hidden" : "deleted";
    return { ok: `${n} product${n === 1 ? "" : "s"} ${verb}.`, at: Date.now() };
  } catch (err) {
    if (err instanceof AdminError) return { error: err.message, at: Date.now() };
    logError("drop-bulk", err);
    return { error: GENERIC_ERROR, at: Date.now() };
  }
}

/** Read one bulk-edit money rule from the form ("" mode = leave as is). */
function moneyRule(formData, name, allowClear) {
  const mode = String(formData.get(`${name}Mode`) ?? "");
  if (allowClear && mode === "clear") return { mode };
  if (!["set", "percent", "add"].includes(mode)) return undefined;
  const raw = String(formData.get(`${name}Value`) ?? "").trim();
  const value = Number(raw);
  if (!raw || !Number.isFinite(value)) throw new AdminError("Enter a number for the price change.");
  if (mode === "set" && value < 0) throw new AdminError("Prices can't be negative.");
  if (mode === "percent" && (value < -95 || value > 1000)) throw new AdminError("Use a percentage between -95 and 1000.");
  return { mode, value };
}

/** Bulk edit: the ticked products, or (scope=all) every product in the view. */
export async function bulkEditDropAction(_prev, formData) {
  await requireAdmin();
  const text = (k, max) => String(formData.get(k) ?? "").slice(0, max);
  try {
    const edits = {};
    const codeFind = text("codeFind", 40);
    if (codeFind) edits.code = { find: codeFind, replace: text("codeReplace", 40) };
    const titleFind = text("titleFind", 100);
    if (titleFind) edits.title = { find: titleFind, replace: text("titleReplace", 100) };
    const brandMode = text("brandMode", 10);
    if (brandMode === "set") edits.brand = { mode: "set", value: text("brand", 60).trim() };
    if (brandMode === "clear") edits.brand = { mode: "clear" };
    const currency = text("currency", 5);
    if (currency === "USD" || currency === "PKR") edits.currency = currency;
    edits.price = moneyRule(formData, "price", false);
    edits.comparePrice = moneyRule(formData, "compare", true);
    if (!edits.code && !edits.title && !edits.brand && !edits.currency && !edits.price && !edits.comparePrice) {
      throw new AdminError("Choose at least one change.");
    }
    const r = await bulkEditDrop({
      edits,
      all: formData.get("scope") === "all",
      ids: formData.getAll("ids").map(String),
      q: text("q", 60),
      status: text("status", 20),
    });
    revalidatePath(BASE);
    const msg = r.changed
      ? `${r.changed} product${r.changed === 1 ? "" : "s"} updated${r.example ? ` (e.g. ${r.example})` : ""}.`
      : "Nothing needed changing.";
    return { ok: msg, at: Date.now() };
  } catch (err) {
    if (err instanceof AdminError) return { error: err.message, at: Date.now() };
    logError("drop-bulk-edit", err);
    return { error: GENERIC_ERROR, at: Date.now() };
  }
}

/** Save the dollar rate and re-price/refresh every published product. */
export async function saveRateAction(_prev, formData) {
  await requireAdmin();
  const raw = String(formData.get("rate") ?? "").trim();
  const rate = Number(raw);
  if (!raw || !Number.isFinite(rate) || rate < 1 || rate > 10000) return { error: "Enter the rupees for 1 dollar, e.g. 280.", at: Date.now() };
  try {
    const { setUsdRate } = await import("@/lib/settings");
    const { syncDropToInventory } = await import("@/lib/admin/dropship-publish");
    await setUsdRate(Math.round(rate * 100) / 100);
    const r = await syncDropToInventory();
    revalidatePath(BASE);
    revalidatePath("/dashboard/catalog");
    return { ok: `Saved. ${r.published} product${r.published === 1 ? "" : "s"} in the inventory${r.blocked ? `, ${r.blocked} not shown (see each product)` : ""}.`, at: Date.now() };
  } catch (err) {
    logError("drop-rate", err);
    return { error: GENERIC_ERROR, at: Date.now() };
  }
}
