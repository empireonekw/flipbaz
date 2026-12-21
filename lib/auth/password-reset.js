import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models";
import { siteConfig } from "@/lib/config";
import { sendEmail } from "@/lib/email";
import { hashPassword } from "./password";

/**
 * "Forgot password" by email.
 *
 * The emailed link holds a random secret; the account stores only its hash and
 * an expiry, so nobody who can read the database can use it. A link works once,
 * for RESET_MINUTES, and asking again replaces the earlier one. Setting the new
 * password signs the account out everywhere. Google-only accounts can use it
 * too, to add a password.
 */

export const RESET_MINUTES = 30;

const hashToken = (token) => createHash("sha256").update(token).digest("hex");
const looksLikeToken = (t) => typeof t === "string" && /^[A-Za-z0-9_-]{43}$/.test(t);

/** Filter for the account a link belongs to, while the link is still good. */
const liveLink = (token) => ({ "passwordReset.hash": hashToken(token), "passwordReset.expiresAt": { $gt: new Date() }, isActive: { $ne: false } });

/**
 * Email a reset link if the address belongs to an active account; otherwise do
 * nothing. Callers must show the same message either way.
 * @param {string} email  lower-cased
 */
export async function sendPasswordReset(email) {
  await connectDB();
  const token = randomBytes(32).toString("base64url");
  const user = await User.findOneAndUpdate(
    { email, isActive: { $ne: false } },
    { $set: { passwordReset: { hash: hashToken(token), expiresAt: new Date(Date.now() + RESET_MINUTES * 60_000) } } },
    { returnDocument: "after" }
  )
    .select("name email")
    .lean();
  if (!user) return;
  // Always our own address from the settings, never the one the request came in on.
  const url = new URL("/reset-password", siteConfig.url);
  url.searchParams.set("token", token);
  await sendEmail({
    to: user.email,
    subject: "Reset your Flip Baz password",
    heading: "Reset your password",
    paragraphs: [`Hi ${user.name.split(/\s+/)[0]},`, "We got a request to reset the password for your Flip Baz account. Choose a new one here:"],
    button: { label: "Choose a new password", url: url.toString() },
    footer: `This link works once and expires in ${RESET_MINUTES} minutes. If you didn't ask for it, ignore this email and your password stays the same. Flip Baz will never ask you for your password.`,
  });
}

/**
 * Whether a link can still be used (doesn't use it up, so mail apps that open
 * links to scan them do no harm).
 * @param {unknown} token
 * @returns {Promise<boolean>}
 */
export async function isResetLinkValid(token) {
  if (!looksLikeToken(token)) return false;
  await connectDB();
  return Boolean(await User.exists(liveLink(token)));
}

/**
 * Set a new password with a reset link and sign the account out everywhere.
 * One atomic update, so a link can't be used twice.
 * @param {unknown} token
 * @param {string} password  already validated
 * @returns {Promise<{ id: string, name: string, email: string } | null>} null when the link is used, expired or wrong
 */
export async function resetPassword(token, password) {
  if (!(await isResetLinkValid(token))) return null;
  const passwordHash = await hashPassword(password);
  const user = await User.findOneAndUpdate(liveLink(token), { $set: { passwordHash }, $unset: { passwordReset: 1 }, $inc: { sessionVersion: 1 } }, { returnDocument: "after" })
    .select("name email")
    .lean();
  return user ? { id: String(user._id), name: user.name, email: user.email } : null;
}

/** Tell the owner their password changed, in case it wasn't them. */
export async function sendPasswordChanged({ name, email }) {
  await sendEmail({
    to: email,
    subject: "Your Flip Baz password was changed",
    heading: "Your password was changed",
    paragraphs: [`Hi ${name.split(/\s+/)[0]},`, "The password for your Flip Baz account was just changed, and you were signed out on all your devices. Log in with the new password."],
    button: { label: "Log in", url: new URL("/login", siteConfig.url).toString() },
    footer: `If this wasn't you, reset your password again now and message us at ${siteConfig.supportEmail}.`,
  });
}
