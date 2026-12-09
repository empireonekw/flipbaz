"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/dal";
import { AdminError } from "@/lib/admin/common";
import { UserHasHistoryError, deleteUser, setUserBlocked } from "@/lib/admin/users";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models";
import { verifyPassword } from "@/lib/auth/password";
import { LIMITS } from "@/lib/security/config";
import { checkLimit, clearLimit, peekLimit, userIdentity } from "@/lib/security/guard";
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

/**
 * Is this the admin's own password? Wrong tries are rate-limited like logins
 * (8 per 15 minutes), so the box can't be used to guess it.
 * @returns {Promise<string|null>} an error message, or null when it matches
 */
async function checkAdminPassword(adminId, password) {
  const key = userIdentity(adminId);
  const limited = peekLimit("admin-reauth", key, LIMITS.loginPerEmail);
  if (limited) return limited.message;
  await connectDB();
  const me = await User.findById(adminId).select("+passwordHash").lean();
  if (!password || !me?.passwordHash || !(await verifyPassword(password, me.passwordHash))) {
    checkLimit("admin-reauth", key, LIMITS.loginPerEmail);
    return "That password is wrong. Nothing was deleted.";
  }
  clearLimit("admin-reauth", key);
  return null;
}

/**
 * Permanently delete a buyer/seller (fields: userId, and `password` when the
 * account has orders, payments or a membership).
 * Without a password, an account with history comes back as
 * `{ needsPassword, history }` so the button can ask for it.
 */
export async function deleteUserAction(_prev, formData) {
  const admin = await requireAdmin();
  const userId = String(formData.get("userId") ?? "");
  const password = formData.has("password") ? String(formData.get("password") ?? "").slice(0, 200) : null;
  try {
    if (password !== null) {
      const wrong = await checkAdminPassword(admin.id, password);
      if (wrong) return { error: wrong, needsPassword: true, history: _prev?.history };
    }
    await deleteUser({ userId, adminId: admin.id, withHistory: password !== null });
  } catch (err) {
    if (err instanceof UserHasHistoryError) return { needsPassword: true, history: err.history };
    if (err instanceof AdminError) return { error: err.message };
    logError("admin-user-delete", err);
    return { error: GENERIC_ERROR };
  }
  refresh();
  return { ok: "Deleted" };
}
