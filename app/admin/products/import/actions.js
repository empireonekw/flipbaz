"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/dal";
import { AdminError } from "@/lib/admin/common";
import { fetchSheetCsv } from "@/lib/admin/dropship";
import { FLIPBAZ_OWNER, fetchImportPhotos, importProducts, retryImportPhotos } from "@/lib/admin/product-import";
import { parseCsv } from "@/lib/csv";
import { readSheetFile } from "@/lib/sheet";
import { SHEET_CURRENCIES } from "@/lib/currency";
import { GENERIC_ERROR, logError } from "@/lib/security/log";

const importPage = (owner) => (owner === FLIPBAZ_OWNER ? "/admin/products/import" : `/admin/sellers/${owner}/import`);

const pct = (v, def, min, max) => {
  const n = Number(String(v ?? "").trim());
  return String(v ?? "").trim() === "" || !Number.isFinite(n) ? def : Math.min(max, Math.max(min, n));
};

/** Import a supplier sheet (Excel/CSV upload or Google Sheets link) for Flip Baz or one seller (`owner`). */
export async function importSheetAction(_prev, formData) {
  await requireAdmin();
  const owner = String(formData.get("owner") ?? "");
  const link = String(formData.get("sheet") ?? "").trim().slice(0, 500);
  const file = formData.get("file");
  const values = {
    sheet: link,
    markup: String(formData.get("markup") ?? ""),
    retail: String(formData.get("retail") ?? ""),
    currency: Object.hasOwn(SHEET_CURRENCIES, String(formData.get("currency"))) ? String(formData.get("currency")) : "AUTO",
    rateGBP: String(formData.get("rateGBP") ?? "").trim().slice(0, 12),
    rateEUR: String(formData.get("rateEUR") ?? "").trim().slice(0, 12),
    categoryId: String(formData.get("categoryId") ?? ""),
    newCategory: String(formData.get("newCategory") ?? "").slice(0, 60),
    days: String(formData.get("days") ?? ""),
  };
  try {
    let rows;
    if (file && typeof file.arrayBuffer === "function" && file.size > 0) {
      if (file.size > 5 * 1024 * 1024) throw new AdminError("That file is too big (max 5 MB).");
      try {
        rows = await readSheetFile(file);
      } catch (err) {
        throw new AdminError(err.message || "Couldn't read that file. Upload an .xlsx or .csv file.");
      }
    } else if (link) {
      rows = parseCsv(await fetchSheetCsv(link));
    } else {
      throw new AdminError("Choose an Excel/CSV file or paste a Google Sheets link.");
    }
    const r = await importProducts({
      owner,
      rows,
      markupPct: pct(values.markup, 15, -90, 500),
      retailPct: pct(values.retail, 30, 0, 500),
      currency: values.currency,
      dollarRates: { GBP: Number(values.rateGBP) || null, EUR: Number(values.rateEUR) || null },
      categoryId: values.categoryId,
      newCategory: values.newCategory,
      processingDays: Math.round(pct(values.days, 5, 0, 60)),
    });
    revalidatePath(importPage(owner));
    revalidatePath("/admin/products");
    return { result: r, values };
  } catch (err) {
    if (err instanceof AdminError) return { error: err.message, values };
    logError("sheet-import", err);
    return { error: GENERIC_ERROR, values };
  }
}

/** Download the next few queued photos for this owner (called in a loop). */
export async function fetchPhotosAction(owner) {
  await requireAdmin();
  try {
    const r = await fetchImportPhotos(String(owner ?? ""), 4);
    if (!r.remaining) {
      revalidatePath("/admin/products");
      revalidatePath("/dashboard/catalog");
      revalidatePath("/catalog");
    }
    return r;
  } catch (err) {
    if (err instanceof AdminError) return { error: err.message };
    logError("import-photos", err);
    return { error: GENERIC_ERROR };
  }
}

/** Queue failed (or missing) photos again for this owner. */
export async function retryPhotosAction(owner) {
  await requireAdmin();
  try {
    const n = await retryImportPhotos(String(owner ?? ""));
    revalidatePath(importPage(owner));
    return { queued: n };
  } catch (err) {
    if (err instanceof AdminError) return { error: err.message };
    logError("import-photos-retry", err);
    return { error: GENERIC_ERROR };
  }
}
