import { z } from "zod";
import { email, joinPhone, password } from "./common.js";
import { findCountry } from "../countries.js";

/** Login form. */
export const loginSchema = z.object({
  email,
  password: z.string().min(1, { message: "Enter your password" }).max(100),
});

/** Asking for a password reset link. */
export const forgotPasswordSchema = z.object({ email });

/** Choosing a new password from the emailed link. */
export const resetPasswordSchema = z
  .object({ newPassword: password, confirmPassword: z.string() })
  .refine((d) => d.newPassword === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords don't match",
    when: (p) => typeof p.value?.newPassword === "string" && typeof p.value?.confirmPassword === "string",
  });

const name = (label) => z.string().trim().min(1, { message: `Enter your ${label}` }).max(40);

/**
 * Buyer or seller sign-up form (sellers verify their ID later, on /seller/verify).
 *
 * Takes the form's raw fields (first/last name, country + city, company,
 * phone code + number, "WhatsApp same as phone" or its own code + number)
 * and outputs what the User model stores: name, phone, whatsapp, city,
 * country, storeName. Errors are keyed by the form field they belong to.
 * With `google`, email and password are left out.
 * @param {{ google: boolean }} opts
 */
function signupFormSchema({ google }) {
  const fields = {
    firstName: name("first name"),
    lastName: name("last name"),
    country: z.string().refine((v) => Boolean(findCountry(v)), { message: "Choose your country" }),
    city: z.string({ message: "Choose your city" }).trim().min(2, { message: "Enter your city" }).max(60),
    company: z.string().trim().max(80).optional().default(""),
    email,
    phoneCode: z.string().optional().default(""),
    phoneNumber: z.string().trim().max(25).optional().default(""),
    whatsappSame: z.string().optional(),
    whatsappCode: z.string().optional().default(""),
    whatsappNumber: z.string().trim().max(25).optional().default(""),
    password,
    terms: z.literal("on", { message: "Please accept the terms to continue" }),
    // BUYER: membership + catalog + orders for their customers. SELLER: lists their own products.
    accountType: z.enum(["BUYER", "SELLER"], { message: "Choose Buyer or Seller" }).default("BUYER"),
  };
  // Signing up with Google: the email comes from Google, and there's no password.
  if (google) {
    delete fields.email;
    delete fields.password;
  }
  return z
    .object(fields)
  // These run even when other fields fail (`when`), so every error shows in one pass.
  .refine((d) => Boolean(joinPhone(d.phoneCode, d.phoneNumber)), {
    path: ["phoneNumber"],
    message: "Enter a valid phone number (e.g. +92 300 1234567)",
    when: () => true,
  })
  .refine((d) => d.whatsappSame === "on" || !d.whatsappNumber || Boolean(joinPhone(d.whatsappCode, d.whatsappNumber)), {
    path: ["whatsappNumber"],
    message: "Check the WhatsApp code and number",
    when: () => true,
  })
  .refine((d) => d.accountType !== "SELLER" || String(d.company ?? "").trim().length >= 2, {
    path: ["company"],
    message: "Enter your shop or business name",
    when: () => true,
  })
  .transform((d) => {
    const phone = joinPhone(d.phoneCode, d.phoneNumber);
    const whatsapp = d.whatsappSame === "on" || !d.whatsappNumber ? phone : joinPhone(d.whatsappCode, d.whatsappNumber);
    return {
      name: `${d.firstName} ${d.lastName}`.replace(/\s+/g, " "),
      email: d.email,
      phone,
      whatsapp,
      country: d.country,
      city: d.city,
      storeName: d.company,
      password: d.password,
      accountType: d.accountType,
    };
  });
}

/** Email sign-up form. */
export const signupSchema = signupFormSchema({ google: false });

/** Finishing a Google sign-up (/signup/google): the same form without email and password. */
export const googleSignupSchema = signupFormSchema({ google: true });


/**
 * Only allow same-site relative redirects after login (blocks
 * "//evil.com" and "https://..." open redirects).
 * @param {unknown} next
 * @returns {string | null}
 */
export function safeNextPath(next) {
  if (typeof next !== "string") return null;
  // Browsers treat "\" like "/", so "/\evil.com" would become "//evil.com".
  if (!next.startsWith("/") || next.startsWith("//") || /[\\\s]/.test(next)) return null;
  return next.slice(0, 200);
}
