import { z } from "zod";

/**
 * Shared zod building blocks. Client-safe (no server imports).
 */

/**
 * Pakistani mobile number. Accepts 03XXXXXXXXX, +923XXXXXXXXX or 923XXXXXXXXX
 * (spaces/dashes allowed) and normalises to 03XXXXXXXXX.
 */
export const pkPhone = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, ""))
  .refine((v) => /^(\+92|92|0)3\d{9}$/.test(v), {
    message: "Enter a mobile number like 0300 1234567",
  })
  .transform((v) => v.replace(/^(\+92|92)/, "0"));

/** Same as pkPhone but empty is allowed (returns ""). */
export const optionalPkPhone = z.union([z.literal(""), pkPhone]).default("");

/**
 * Join a dial code and a local number into one stored phone number.
 * Pakistan (+92) is stored the local way (03XXXXXXXXX) like the rest of the
 * app; other countries as +<code><digits>. Returns null when it doesn't look
 * like a real number.
 * @param {string} dial  digits only, e.g. "92"
 * @param {string} number
 * @returns {string|null}
 */
export function joinPhone(dial, number) {
  const code = String(dial ?? "").replace(/\D/g, "");
  let digits = String(number ?? "").replace(/[\s()-]/g, "");
  if (!/^\+?\d+$/.test(digits) || !/^\d{1,4}$/.test(code)) return null;
  digits = digits.replace(/^\+/, "");
  if (digits.startsWith(code) && digits.length > code.length + 6) digits = digits.slice(code.length);
  digits = digits.replace(/^0+/, "");
  if (code === "92") return /^3\d{9}$/.test(digits) ? `0${digits}` : null;
  return digits.length >= 6 && digits.length <= 14 ? `+${code}${digits}` : null;
}

/**
 * Any mobile number: Pakistani (normalised to 03XXXXXXXXX) or international
 * written with its + code (e.g. +971 50 123 4567).
 */
export const anyPhone = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s()-]/g, ""))
  .refine((v) => /^(\+92|92|0)3\d{9}$/.test(v) || /^\+\d{8,15}$/.test(v), {
    message: "Enter a number like 0300 1234567, or +971 50 1234567 from abroad",
  })
  .transform((v) => v.replace(/^(\+92|92)(?=3\d{9}$)/, "0"));

/** Same as anyPhone but empty is allowed (returns ""). */
export const optionalAnyPhone = z.union([z.literal(""), anyPhone]).default("");

export const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ message: "Enter a valid email address" }))
  .refine((v) => v.length <= 120, { message: "Email is too long" });

/** New passwords: bcrypt only uses the first 72 bytes, so cap there. */
export const password = z
  .string()
  .min(8, { message: "Use at least 8 characters" })
  .refine((v) => new TextEncoder().encode(v).length <= 72, { message: "Use at most 72 characters" });

/**
 * Convert FormData into a plain object (last value wins for repeated keys).
 * @param {FormData} formData
 * @returns {Record<string, string>}
 */
export function formToObject(formData) {
  const out = {};
  for (const [key, value] of formData.entries()) {
    if (key.startsWith("$ACTION")) continue;
    if (typeof value === "string") out[key] = value;
  }
  return out;
}

/**
 * Flatten zod errors to { field: "first message" } for forms.
 * @param {import("zod").ZodError} error
 * @returns {Record<string, string>}
 */
export function fieldErrors(error) {
  const out = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_form";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
