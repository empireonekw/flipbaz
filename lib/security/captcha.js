import "server-only";
import { logError } from "./log.js";

/**
 * Google reCAPTCHA v2 ("I'm not a robot" checkbox), checked on the server.
 *
 * Turned on by two env vars (see .env.example):
 *   NEXT_PUBLIC_RECAPTCHA_SITE_KEY  shown in the page (components/ui/Captcha.jsx)
 *   RECAPTCHA_SECRET_KEY            used only here
 * With no secret key set, the check is skipped, so local setups and the
 * time before the keys are added keep working.
 */

const VERIFY_URL = "https://www.google.com/recaptcha/api/siteverify";

/** Form field the reCAPTCHA widget fills in inside the <form>. */
export const CAPTCHA_FIELD = "g-recaptcha-response";

/** Shown under the checkbox when the check fails. */
export const CAPTCHA_ERROR = "Please tick “I'm not a robot” and try again.";

/** True when the server will require a solved captcha. */
export function captchaEnabled() {
  return Boolean(process.env.RECAPTCHA_SECRET_KEY);
}

/**
 * Ask Google whether the token from the form is a real, fresh solve.
 * Fails closed (returns false) on a network error.
 * @param {FormData} formData
 * @param {string} [ip]  the visitor's IP, if known
 * @returns {Promise<boolean>} true when it passes (or the captcha is off)
 */
export async function verifyCaptcha(formData, ip) {
  const secret = process.env.RECAPTCHA_SECRET_KEY;
  if (!secret) return true;

  const token = String(formData.get(CAPTCHA_FIELD) ?? "");
  if (!token || token.length > 4000) return false;

  const body = new URLSearchParams({ secret, response: token });
  if (ip) body.set("remoteip", ip);
  try {
    const res = await fetch(VERIFY_URL, { method: "POST", body, signal: AbortSignal.timeout(8000), cache: "no-store" });
    const data = await res.json();
    return data?.success === true;
  } catch (err) {
    logError("captcha", err);
    return false;
  }
}
