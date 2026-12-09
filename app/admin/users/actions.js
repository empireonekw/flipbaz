"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/dal";
import { AdminError } from "@/lib/admin/common";
import { deleteUser, setUserBlocked } from "@/lib/admin/users";
import { GENERIC_ERROR, logError } from "@/lib/security/log";

/** Pages that list users or show their products. */
function refresh() {
  revalidatePath("/admin/users");
  revalidatePath("/admin/members");
  revalidatePath("/admin/sellers");
  revalidatePath("/admin", "layout");
  revalidatePath("/catalog");
}

/** Block or unblock a buyer/seller (fields: userId, blocked "true"|"false"). */
export async function setUserBlockedAction(_prev, formData) {
  const admin = await requireAdmin();
  try {
    await setUserBlocked({
      userId: String(formData.get("userId") ?? ""),
      blocked: formData.get("blocked") === "true",
      adminId: admin.id,
    });
  } catch (err) {
    if (err instanceof AdminError) return { error: err.message };
    logError("admin-user-block", err);
    return { error: GENERIC_ERROR };
  }
  refresh();
  return { ok: "Saved" };
}

/** Permanently delete a buyer/seller with no orders or payments (field: userId). */
export async function deleteUserAction(_prev, formData) {
  const admin = await requireAdmin();
  try {
    await deleteUser({ userId: String(formData.get("userId") ?? ""), adminId: admin.id });
  } catch (err) {
    if (err instanceof AdminError) return { error: err.message };
    logError("admin-user-delete", err);
    return { error: GENERIC_ERROR };
  }
  refresh();
  return { ok: "Deleted" };
}
