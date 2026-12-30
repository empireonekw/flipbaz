import "server-only";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models";
import { verifyPassword } from "./password";
import { LIMITS } from "@/lib/security/config";
import { checkLimit, clearLimit, peekLimit, userIdentity } from "@/lib/security/guard";

/**
 * Ask the signed-in admin for their own password before a big delete.
 * Wrong tries are rate-limited like logins (8 per 15 minutes), so the box
 * can't be used to guess it.
 * @param {string} adminId
 * @param {string} password
 * @returns {Promise<string|null>} an error message, or null when it matches
 */
export async function checkAdminPassword(adminId, password) {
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
