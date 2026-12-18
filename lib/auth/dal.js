import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models";
import { getSession } from "./session";

/**
 * Data Access Layer for authentication.
 *
 * Every protected page, Server Action and Route Handler should call one of
 * these helpers. `proxy.js` only does a quick cookie check for redirects; the
 * real decision is made here, against the database, so a deleted or disabled
 * account (or a changed role) takes effect immediately.
 */

/**
 * @typedef {Object} CurrentUser
 * @property {string} id
 * @property {string} name
 * @property {string} email
 * @property {"BUYER"|"SELLER"|"ADMIN"} role
 * @property {string} [phone]
 * @property {string} [whatsapp]
 * @property {string} [city]
 * @property {string} [verification]  SELLERs only: NOT_STARTED | SELFIE_NEEDED | PENDING | APPROVED | REJECTED
 */

/**
 * The signed-in user, or null. Memoised per request with React `cache`, so
 * calling it from several components costs one DB lookup.
 * @returns {Promise<CurrentUser | null>}
 */
export const getCurrentUser = cache(async () => {
  const session = await getSession();
  if (!session || !mongoose.isValidObjectId(session.userId)) return null;

  await connectDB();
  const user = await User.findById(session.userId)
    .select("name email role phone whatsapp city isActive sessionVersion sellerVerification.status")
    .lean();
  if (!user || user.isActive === false) return null;
  // Sessions issued before a password change / disable are no longer valid.
  if ((user.sessionVersion ?? 0) !== (session.ver ?? 0)) return null;

  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone ?? "",
    whatsapp: user.whatsapp ?? "",
    city: user.city ?? "",
    // SELLERs only: identity check state (see SELLER_VERIFICATION_STATUSES).
    ...(user.role === "SELLER" ? { verification: user.sellerVerification?.status ?? "NOT_STARTED" } : {}),
  };
});

/**
 * Require any signed-in user, else redirect to /login.
 * @param {string} [next] path to come back to after login
 * @returns {Promise<CurrentUser>}
 */
export async function requireUser(next) {
  const user = await getCurrentUser();
  if (!user) {
    const qs = next ? `?next=${encodeURIComponent(next)}` : "";
    // A validly signed cookie for a deleted/disabled account would make
    // proxy.js bounce /login back here forever. Pages can't change cookies,
    // so hand off to a route handler that clears it first.
    if (await getSession()) redirect(`/auth/reset-session${qs}`);
    redirect(`/login${qs}`);
  }
  return user;
}

/**
 * Require an ADMIN. Anyone else gets a plain 404, so the admin area isn't
 * advertised to buyers or visitors (proxy.js does the same at the edge).
 * @returns {Promise<CurrentUser>}
 */
export async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") notFound();
  return user;
}

/**
 * Require a BUYER (the member dashboard), else send the user to their own home.
 * @param {string} [next]
 * @returns {Promise<CurrentUser>}
 */
export async function requireBuyer(next = "/dashboard") {
  const user = await requireUser(next);
  if (user.role !== "BUYER") redirect(homeForRole(user.role));
  if (!user.phone) redirect(phonePage(next));
  return user;
}

/**
 * Require a SELLER (the seller area, /seller), else send the user home.
 * Unverified sellers can use their dashboard; pages and actions that list or
 * change products pass `{ requireVerified: true }`, which sends sellers whose
 * ID + live selfie isn't approved yet to /seller/verify.
 * @param {string} [next]
 * @param {{ requireVerified?: boolean }} [opts]
 * @returns {Promise<CurrentUser>}
 */
export async function requireSeller(next = "/seller", { requireVerified = false } = {}) {
  const user = await requireUser(next);
  if (user.role !== "SELLER") redirect(homeForRole(user.role));
  if (!user.phone) redirect(phonePage(next));
  if (requireVerified && user.verification !== "APPROVED") redirect("/seller/verify");
  return user;
}

/** Buyers and sellers must have a phone number; older accounts add it here first. */
const phonePage = (next) => `/account/phone?next=${encodeURIComponent(next)}`;

/**
 * Home route for a role.
 * @param {"BUYER"|"SELLER"|"ADMIN"} role
 * @returns {string}
 */
export function homeForRole(role) {
  if (role === "ADMIN") return "/admin";
  return role === "SELLER" ? "/seller" : "/dashboard";
}
