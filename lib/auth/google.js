import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { siteConfig } from "@/lib/config";

/**
 * "Continue with Google" (OAuth 2.0 / OpenID Connect, authorization code flow
 * with PKCE). Flow:
 *   1. /auth/google           makes state + nonce + PKCE secret, keeps them in a
 *                             short httpOnly cookie, sends the visitor to Google.
 *   2. Google                 the visitor picks an account and agrees.
 *   3. /auth/google/callback  checks the state, swaps the code for Google's
 *                             signed ID token (server to server, with our secret),
 *                             checks its signature, audience, nonce and that the
 *                             email is verified. Then: known account → signed in;
 *                             new person → /signup/google to pick Buyer/Seller and
 *                             give a phone number before the account is made.
 *
 * Needs GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET (Google Cloud Console). The
 * button only shows when both are set.
 */

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const ISSUERS = ["https://accounts.google.com", "accounts.google.com"];
const googleKeys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));

/**
 * Cookie holding one attempt's state while the visitor is at Google
 * (path-limited, 10 minutes). Named after the state, so attempts never overwrite
 * each other. Null for a state that isn't one of ours.
 * @param {string|null} state
 */
export const googleStateCookie = (state) => (typeof state === "string" && /^[A-Za-z0-9_-]{32}$/.test(state) ? `fb_g_${state}` : null);
/** Cookie holding a new person's verified Google details until they finish sign-up (30 minutes). */
export const GOOGLE_SIGNUP_COOKIE = "fb_google_signup";
export const GOOGLE_STATE_TTL = 10 * 60;
export const GOOGLE_SIGNUP_TTL = 30 * 60;

/** Error whose message is safe to show on the login page. */
export class GoogleAuthError extends Error {}

/** Whether "Continue with Google" is set up. */
export const googleEnabled = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

/**
 * Where Google sends the visitor back. Must match an "Authorised redirect URI"
 * in Google Cloud exactly. GOOGLE_REDIRECT_URI overrides the default.
 */
export function googleRedirectUri() {
  return process.env.GOOGLE_REDIRECT_URI || `${siteConfig.url.replace(/\/+$/, "")}/auth/google/callback`;
}

const b64url = (buf) => Buffer.from(buf).toString("base64url");

/**
 * Fresh secrets for one sign-in attempt, and the Google URL to send the visitor to.
 * @returns {{ url: string, state: string, nonce: string, verifier: string }}
 */
export function startGoogleSignIn() {
  const state = b64url(randomBytes(24));
  const nonce = b64url(randomBytes(24));
  const verifier = b64url(randomBytes(48));
  const challenge = b64url(createHash("sha256").update(verifier).digest());
  const url = new URL(AUTH_URL);
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID,
    redirect_uri: googleRedirectUri(),
    response_type: "code",
    scope: "openid email profile",
    state,
    nonce,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return { url: url.toString(), state, nonce, verifier };
}

/**
 * Swap the code Google sent back for the person's verified details.
 * @param {{ code: string, verifier: string, nonce: string }} input
 * @returns {Promise<{ googleId: string, email: string, firstName: string, lastName: string }>}
 * @throws {GoogleAuthError}
 */
export async function finishGoogleSignIn({ code, verifier, nonce }) {
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      redirect_uri: googleRedirectUri(),
      grant_type: "authorization_code",
      code_verifier: verifier,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || typeof data.id_token !== "string") {
    // Only Google's error code (e.g. "invalid_grant"), never the secret or tokens.
    throw new Error(`Google token exchange failed: ${res.status} ${String(data.error ?? "")}`.slice(0, 120));
  }

  const { payload } = await jwtVerify(data.id_token, googleKeys, {
    issuer: ISSUERS,
    audience: process.env.GOOGLE_CLIENT_ID,
    algorithms: ["RS256"],
  });
  if (payload.nonce !== nonce) throw new GoogleAuthError("That Google sign-in expired. Please try again.");
  if (payload.email_verified !== true || typeof payload.email !== "string") {
    throw new GoogleAuthError("Your Google account's email isn't verified, so we can't use it. Please sign up with email instead.");
  }
  const email = payload.email.trim().toLowerCase();
  if (email.length > 120) throw new GoogleAuthError("That email address is too long for Flip Baz.");
  const clip = (v) => String(v ?? "").trim().slice(0, 40);
  const full = clip(payload.name);
  return {
    googleId: String(payload.sub),
    email,
    firstName: clip(payload.given_name) || full.split(/\s+/)[0] || "",
    lastName: clip(payload.family_name) || full.split(/\s+/).slice(1).join(" "),
  };
}
