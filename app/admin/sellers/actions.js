"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/dal";
import { AdminError } from "@/lib/admin/common";
import { setSellerActive } from "@/lib/admin/sellers";
import { GENERIC_ERROR, logError } from "@/lib/security/log";

/** Disable / re-enable a SELLER account (fields: userId, active "true"|"false"). */
export async function setSellerActiveAction(_prev, formData) {
  await requireAdmin();
  try {
    await setSellerActive(String(formData.get("userId") ?? ""), formData.get("active") === "true");
  } catch (err) {
    if (err instanceof AdminError) return { error: err.message };
    logError("admin-seller-active", err);
    return { error: GENERIC_ERROR };
  }
  revalidatePath("/admin/sellers");
  revalidatePath("/catalog");
  return { ok: "Saved" };
}
