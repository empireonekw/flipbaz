"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/dal";
import { AdminError } from "@/lib/admin/common";
import { remindUnverifiedSellers, setSellerActive } from "@/lib/admin/sellers";
import { reviewVerification, VerificationError } from "@/lib/seller-verification";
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

/** Approve / reject a seller's CNIC + selfie (fields: userId, approve "true"|"false", note). */
export async function reviewSellerAction(_prev, formData) {
  const admin = await requireAdmin();
  const userId = String(formData.get("userId") ?? "");
  try {
    await reviewVerification({
      userId,
      approve: formData.get("approve") === "true",
      note: String(formData.get("note") ?? "").slice(0, 500),
      adminId: admin.id,
    });
  } catch (err) {
    if (err instanceof VerificationError) return { error: err.message };
    logError("admin-seller-review", err);
    return { error: GENERIC_ERROR };
  }
  revalidatePath("/admin/sellers");
  revalidatePath(`/admin/sellers/${userId}`);
  revalidatePath("/admin", "layout");
  redirect(`/admin/sellers/${userId}`);
}

/** Remind every unverified seller to verify (Updates feed alert). */
export async function remindUnverifiedAction() {
  await requireAdmin();
  try {
    const n = await remindUnverifiedSellers();
    return { ok: n ? `Reminder sent to ${n} seller${n === 1 ? "" : "s"}.` : "No unverified sellers to remind." };
  } catch (err) {
    logError("admin-seller-remind", err);
    return { error: GENERIC_ERROR };
  }
}
