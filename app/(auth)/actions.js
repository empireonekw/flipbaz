"use server";

import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSession, deleteSession } from "@/lib/auth/session";
import { homeForRole, requireUser } from "@/lib/auth/dal";
import { forgotPasswordSchema, googleSignupSchema, loginSchema, resetPasswordSchema, signupSchema, safeNextPath } from "@/lib/validators/auth";
import { resetPassword, sendPasswordChanged, sendPasswordReset } from "@/lib/auth/password-reset";
import { emailEnabled } from "@/lib/email";
import { verifyPurposeToken } from "@/lib/auth/token";
import { GOOGLE_SIGNUP_COOKIE } from "@/lib/auth/google";
import { joinPhone } from "@/lib/validators/common";
import { fieldErrors, formToObject } from "@/lib/validators/common";
import { LIMITS } from "@/lib/security/config";
import {
  checkAccount,
  checkBlocked,
  checkLimit,
  clearLimit,
  emailIdentity,
  peekLimit,
  requestIp,
  userIdentity,
} from "@/lib/security/guard";
import { GENERIC_ERROR, logError } from "@/lib/security/log";
import { CAPTCHA_ERROR, verifyCaptcha } from "@/lib/security/captcha";

/**
 * @typedef {Object} FormState
 * @property {Record<string, string>} [errors]  field → message
 * @property {string} [message]                 form-level error
 * @property {Record<string, string>} [values]  echoed back so inputs keep their text
 */

/**
 * A bcrypt hash of a random string, compared against when the email isn't
 * found, so "unknown email" and "wrong password" take the same time.
 */
const DUMMY_HASH = "$2b$12$5RDECdp5w6.QE41PvXRnzup8mFpcVnf96hk6Jh76jrB48NRHF3oVe";

/** Only these fields are echoed back to the signup form after an error. */
const SIGNUP_ECHO = [
  "firstName", "lastName", "country", "city", "cityOther", "company", "email",
  "phoneCode", "phoneNumber", "whatsappSame", "whatsappCode", "whatsappNumber", "terms", "accountType",
];

/**
 * Log in with email + password.
 *
 * Protections, in order: blocked-IP check → per-IP attempt limit → per-email
 * failed-attempt limit → record which account this IP is using (an IP trying
 * too many different accounts gets blocked) → constant-time password check.
 *
 * @param {FormState} _prev
 * @param {FormData} formData
 * @returns {Promise<FormState>}
 */
export async function loginAction(_prev, formData) {
  const raw = formToObject(formData);
  const values = { email: String(raw.email ?? "").slice(0, 120) };
  const ip = await requestIp();

  const gate = checkBlocked(ip) ?? checkLimit("login-ip", ip, LIMITS.loginPerIp);
  if (gate) return { ...gate, values };

  const parsed = loginSchema.safeParse(raw);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values };
  if (!(await verifyCaptcha(formData, ip))) return { errors: { captcha: CAPTCHA_ERROR }, values };

  const emailKey = emailIdentity(parsed.data.email);
  const tooManyFailures = peekLimit("login-fail", emailKey, LIMITS.loginPerEmail);
  if (tooManyFailures) return { ...tooManyFailures, values };

  let user;
  try {
    await connectDB();
    user = await User.findOne({ email: parsed.data.email })
      .select("+passwordHash name role isActive sessionVersion")
      .lean();
  } catch (err) {
    logError("login", err);
    return { message: GENERIC_ERROR, values };
  }

  const abuse = checkAccount(ip, user ? userIdentity(String(user._id)) : emailKey);
  if (abuse) return { ...abuse, values };

  const ok = await verifyPassword(parsed.data.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) {
    checkLimit("login-fail", emailKey, LIMITS.loginPerEmail);
    return { message: "That email and password don't match. Please try again.", values };
  }
  if (user.isActive === false) {
    return { message: "This account has been disabled. Please contact support.", values };
  }

  clearLimit("login-fail", emailKey);
  await createSession(user);
  redirect(safeNextPath(raw.next) ?? homeForRole(user.role));
}

/**
 * Create a BUYER or SELLER account (the form's "account type") and sign them in. Limited per IP, and each new
 * account counts toward the IP's cross-account threshold.
 * @param {FormState} _prev
 * @param {FormData} formData
 * @returns {Promise<FormState>}
 */
export async function signupAction(_prev, formData) {
  const raw = formToObject(formData);
  const values = Object.fromEntries(SIGNUP_ECHO.map((k) => [k, String(raw[k] ?? "").slice(0, 120)]));
  const ip = await requestIp();

  const gate = checkBlocked(ip);
  if (gate) return { ...gate, values };

  // City comes from the country's list, or the "Other city" text box.
  const parsed = signupSchema.safeParse({ ...raw, city: raw.city === "__other" ? raw.cityOther : raw.city });
  if (!parsed.success) {
    const errors = fieldErrors(parsed.error);
    if (errors.city && raw.city === "__other") errors.cityOther = errors.city;
    return { errors, values };
  }

  const limited = checkLimit("signup-ip", ip, LIMITS.signupPerIp);
  if (limited) return { ...limited, values };
  if (!(await verifyCaptcha(formData, ip))) return { errors: { captcha: CAPTCHA_ERROR }, values };

  const { name, email, phone, whatsapp, country, city, password, accountType, storeName } = parsed.data;
  const isSeller = accountType === "SELLER";

  let user;
  try {
    await connectDB();
    if (await User.exists({ email })) {
      return { errors: { email: "An account with this email already exists. Try logging in." }, values };
    }
    user = await User.create({
      name,
      email,
      phone,
      whatsapp: whatsapp || phone,
      country,
      city,
      // Optional shop or business name for buyers; required for sellers (shown on their products).
      ...(storeName ? { storeName } : {}),
      passwordHash: await hashPassword(password),
      role: isSeller ? "SELLER" : "BUYER",
      // Sellers verify their identity later, before their first listing (/seller/verify).
      ...(isSeller ? { sellerSince: new Date(), sellerVerification: { status: "NOT_STARTED" } } : {}),
    });
  } catch (err) {
    if (err?.code === 11000) return { errors: { email: "An account with this email already exists." }, values };
    logError("signup", err);
    return { message: GENERIC_ERROR, values };
  }

  // The account exists either way; a blocked IP just isn't signed in to it.
  const abuse = checkAccount(ip, userIdentity(String(user._id)));
  if (abuse) return { ...abuse, values };

  await createSession(user);
  if (isSeller) redirect("/seller");
  redirect(safeNextPath(raw.next) ?? "/dashboard");
}

/**
 * Finish a "Continue with Google" sign-up (/signup/google). The name, email
 * and Google id come from the signed cookie the Google callback set (never
 * from the form); the form adds Buyer/Seller, phone, country, city and shop
 * name. The account gets no usable password (a hash of a random secret), so
 * they sign in with Google.
 * @param {FormState} _prev
 * @param {FormData} formData
 * @returns {Promise<FormState>}
 */
export async function googleSignupAction(_prev, formData) {
  const raw = formToObject(formData);
  const values = Object.fromEntries(SIGNUP_ECHO.map((k) => [k, String(raw[k] ?? "").slice(0, 120)]));
  const store = await cookies();
  const google = await verifyPurposeToken(store.get(GOOGLE_SIGNUP_COOKIE)?.value, "google-signup");
  if (!google?.email || !google?.googleId) {
    return { message: "Your Google sign-in timed out. Please go back and click \u201cContinue with Google\u201d again.", values };
  }

  const ip = await requestIp();
  const gate = checkBlocked(ip);
  if (gate) return { ...gate, values };

  const parsed = googleSignupSchema.safeParse({ ...raw, city: raw.city === "__other" ? raw.cityOther : raw.city });
  if (!parsed.success) {
    const errors = fieldErrors(parsed.error);
    if (errors.city && raw.city === "__other") errors.cityOther = errors.city;
    return { errors, values };
  }
  const limited = checkLimit("signup-ip", ip, LIMITS.signupPerIp);
  if (limited) return { ...limited, values };

  const { name, phone, whatsapp, country, city, accountType, storeName } = parsed.data;
  const isSeller = accountType === "SELLER";
  const email = String(google.email);
  let user;
  try {
    await connectDB();
    if (await User.exists({ $or: [{ email }, { googleId: String(google.googleId) }] })) {
      return { message: "You already have an account. Go to Log in and click \u201cContinue with Google\u201d.", values };
    }
    user = await User.create({
      name,
      email,
      googleId: String(google.googleId),
      phone,
      whatsapp: whatsapp || phone,
      country,
      city,
      ...(storeName ? { storeName } : {}),
      passwordHash: await hashPassword(randomBytes(32).toString("hex")),
      role: isSeller ? "SELLER" : "BUYER",
      ...(isSeller ? { sellerSince: new Date(), sellerVerification: { status: "NOT_STARTED" } } : {}),
    });
  } catch (err) {
    if (err?.code === 11000) return { message: "You already have an account. Go to Log in and click \u201cContinue with Google\u201d.", values };
    logError("google-signup", err);
    return { message: GENERIC_ERROR, values };
  }
  store.delete(GOOGLE_SIGNUP_COOKIE);

  const abuse = checkAccount(ip, userIdentity(String(user._id)));
  if (abuse) return { ...abuse, values };

  await createSession(user);
  if (isSeller) redirect("/seller");
  redirect(safeNextPath(google.next) ?? "/dashboard");
}

/**
 * Add the missing phone number to the signed-in account (/account/phone).
 * Buyers and sellers without one are sent there before their dashboard.
 * @param {FormState} _prev
 * @param {FormData} formData
 * @returns {Promise<FormState>}
 */
export async function addPhoneAction(_prev, formData) {
  const user = await requireUser("/account/phone");
  const raw = formToObject(formData);
  const values = { phoneCode: String(raw.phoneCode ?? "").slice(0, 6), phoneNumber: String(raw.phoneNumber ?? "").slice(0, 25) };
  const limited = checkLimit("profile", user.id, LIMITS.profileUpdate);
  if (limited) return { ...limited, values };
  const phone = joinPhone(values.phoneCode, values.phoneNumber);
  if (!phone) return { errors: { phoneNumber: "Enter a valid phone number (e.g. +92 300 1234567)" }, values };
  try {
    await connectDB();
    const doc = await User.findById(user.id).select("whatsapp").lean();
    await User.updateOne({ _id: user.id }, { $set: { phone, ...(doc?.whatsapp ? {} : { whatsapp: phone }) } });
  } catch (err) {
    logError("add-phone", err);
    return { message: GENERIC_ERROR, values };
  }
  redirect(safeNextPath(raw.next) ?? homeForRole(user.role));
}

/**
 * Email a password reset link. The reply never says whether the email has an
 * account, and the lookup and sending happen after the reply, so its timing
 * doesn't give it away either.
 * @param {FormState} _prev
 * @param {FormData} formData
 * @returns {Promise<FormState & { sentTo?: string }>}
 */
export async function forgotPasswordAction(_prev, formData) {
  const raw = formToObject(formData);
  const values = { email: String(raw.email ?? "").slice(0, 120) };
  const ip = await requestIp();
  const gate = checkBlocked(ip) ?? checkLimit("reset-ip", ip, LIMITS.passwordResetPerIp);
  if (gate) return { ...gate, values };

  const parsed = forgotPasswordSchema.safeParse(raw);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values };
  if (!(await verifyCaptcha(formData, ip))) return { errors: { captcha: CAPTCHA_ERROR }, values };
  if (!emailEnabled()) return { message: "We can't send emails right now. Please message us on WhatsApp.", values };

  const { email } = parsed.data;
  const limited = checkLimit("reset-email", emailIdentity(email), LIMITS.passwordResetPerEmail);
  if (limited) return { ...limited, values };

  after(() => sendPasswordReset(email).catch((err) => logError("password-reset-email", err)));
  return { sentTo: email };
}

/**
 * Save the new password from an emailed link, then go to the login page.
 * @param {FormState} _prev
 * @param {FormData} formData
 * @returns {Promise<FormState & { expired?: boolean }>}
 */
export async function resetPasswordAction(_prev, formData) {
  const ip = await requestIp();
  const gate = checkBlocked(ip) ?? checkLimit("reset-save-ip", ip, LIMITS.passwordResetPerIp);
  if (gate) return gate;

  const raw = formToObject(formData);
  const parsed = resetPasswordSchema.safeParse(raw);
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };

  let user;
  try {
    user = await resetPassword(raw.token, parsed.data.newPassword);
  } catch (err) {
    logError("password-reset", err);
    return { message: GENERIC_ERROR };
  }
  if (!user) return { expired: true };

  clearLimit("login-fail", emailIdentity(user.email));
  after(() => sendPasswordChanged(user).catch((err) => logError("password-changed-email", err)));
  await deleteSession(); // whoever was signed in on this browser
  redirect("/login?reset=done");
}

/** Sign out and go back to the home page. */
export async function logoutAction() {
  await deleteSession();
  redirect("/");
}
