"use server";

import { connectDB } from "@/lib/db";
import { ContactMessage } from "@/lib/models";
import { contactSchema } from "@/lib/validators/contact";
import { email, fieldErrors, formToObject } from "@/lib/validators/common";
import { LIMITS } from "@/lib/security/config";
import { checkBlocked, checkLimit, requestIp } from "@/lib/security/guard";

/** Fields echoed back to the form after an error (never the honeypot). */
const ECHO = ["name", "email", "phone", "message"];
import { logError } from "@/lib/security/log";
import { CAPTCHA_ERROR, verifyCaptcha } from "@/lib/security/captcha";

/**
 * Save a contact-form message for the admin inbox.
 * Bots that fill the hidden honeypot get a fake success and nothing is saved.
 * @param {Object} _prev
 * @param {FormData} formData
 * @returns {Promise<{ ok?: boolean, errors?: Record<string,string>, values?: Record<string,string>, message?: string }>}
 */
export async function sendContactMessage(_prev, formData) {
  const raw = formToObject(formData);
  const values = Object.fromEntries(ECHO.map((k) => [k, String(raw[k] ?? "").slice(0, 3000)]));
  if (raw.website) return { ok: true };

  const ip = await requestIp();
  const gate = checkBlocked(ip) ?? checkLimit("contact-ip", ip, LIMITS.contactPerIp);
  if (gate) return { ...gate, values };

  const parsed = contactSchema.safeParse(raw);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values };
  if (!(await verifyCaptcha(formData, ip))) return { errors: { captcha: CAPTCHA_ERROR }, values };

  try {
    await connectDB();
    const { name, email, phone, message } = parsed.data;
    await ContactMessage.create({ name, email, phone, message });
  } catch (err) {
    logError("contact-message", err);
    return {
      message: "We couldn't send your message just now. Please try again, or reach us on WhatsApp.",
      values,
    };
  }
  return { ok: true };
}

/**
 * Footer "Get in touch" box: saves the email to the admin inbox (as a contact
 * message) so the team can send product news. Honeypot + per-IP limit like
 * the contact form.
 * @param {Object} _prev
 * @param {FormData} formData
 * @returns {Promise<{ ok?: boolean, error?: string }>}
 */
export async function subscribeToUpdates(_prev, formData) {
  if (formData.get("website")) return { ok: true };
  const ip = await requestIp();
  const gate = checkBlocked(ip) ?? checkLimit("subscribe-ip", ip, LIMITS.contactPerIp);
  if (gate) return { error: gate.message ?? "Too many tries. Please wait a few minutes." };

  const parsed = email.safeParse(String(formData.get("email") ?? "").slice(0, 200));
  if (!parsed.success) return { error: "Enter a valid email address." };

  try {
    await connectDB();
    await ContactMessage.create({
      name: "Updates subscriber",
      email: parsed.data,
      message: "Please send me Flip Baz updates and new products. (Sent from the website footer.)",
    });
  } catch (err) {
    logError("subscribe", err);
    return { error: "We couldn't save that just now. Please try again." };
  }
  return { ok: true };
}
