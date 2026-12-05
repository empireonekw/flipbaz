import { z } from "zod";
import { email, optionalPkPhone, password, pkPhone } from "./common.js";

/** Login form. */
export const loginSchema = z.object({
  email,
  password: z.string().min(1, { message: "Enter your password" }).max(100),
});

/** Buyer or seller sign-up form (sellers verify their ID later, on /seller/verify). */
export const signupSchema = z
  .object({
    name: z.string().trim().min(2, { message: "Enter your full name" }).max(80),
    email,
    phone: pkPhone,
    whatsapp: optionalPkPhone,
    city: z.string().trim().min(2, { message: "Enter your city" }).max(60),
    password,
    confirmPassword: z.string(),
    terms: z.literal("on", { message: "Please accept the terms to continue" }),
    // BUYER: membership + catalog + orders for their customers. SELLER: lists their own products.
    accountType: z.enum(["BUYER", "SELLER"], { message: "Choose Buyer or Seller" }).default("BUYER"),
    storeName: z.string().trim().max(80).optional().default(""),
  })
  .refine((d) => d.accountType !== "SELLER" || d.storeName.length >= 2, {
    path: ["storeName"],
    message: "Enter your shop or business name",
    when: (payload) => payload.value?.accountType === "SELLER",
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords don't match",
    // Run even when other fields fail, so every error shows in one pass.
    when: (payload) =>
      typeof payload.value?.password === "string" &&
      typeof payload.value?.confirmPassword === "string",
  });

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
