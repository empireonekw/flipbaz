import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models";
import {
  GOOGLE_SIGNUP_COOKIE,
  GOOGLE_SIGNUP_TTL,
  googleStateCookie,
  GoogleAuthError,
  finishGoogleSignIn,
  googleEnabled,
} from "@/lib/auth/google";
import { signPurposeToken, verifyPurposeToken } from "@/lib/auth/token";
import { createSession } from "@/lib/auth/session";
import { homeForRole } from "@/lib/auth/dal";
import { checkAccount, checkBlocked, userIdentity } from "@/lib/security/guard";
import { ipFromHeaders } from "@/lib/security/ip";
import { logError } from "@/lib/security/log";
import { siteUrl } from "@/lib/site-url";

const cookieBase = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" };

/**
 * GET /auth/google/callback?code=…&state=…  (Google sends the visitor here)
 *
 * Checks the state, gets the person's verified Google details, then:
 *   - an account with this Google id, or this email → signed in (a Google id is
 *     linked to an email account the first time);
 *   - nobody yet → their Google details go in a short signed cookie and they
 *     finish on /signup/google (Buyer/Seller, phone number…).
 */
export async function GET(request) {
  const url = new URL(request.url);
  const stateCookie = googleStateCookie(url.searchParams.get("state"));
  const go = (path) => {
    const res = NextResponse.redirect(siteUrl(path, request));
    if (stateCookie) res.cookies.set(stateCookie, "", { ...cookieBase, path: "/auth/google", maxAge: 0 });
    res.headers.set("Cache-Control", "no-store");
    return res;
  };
  if (!googleEnabled()) return go("/login?google=off");
  if (url.searchParams.get("error")) return go("/login?google=cancelled");

  const raw = stateCookie ? request.cookies.get(stateCookie)?.value : undefined;
  const saved = await verifyPurposeToken(raw, "google-login");
  const code = url.searchParams.get("code");
  if (!saved || !code || url.searchParams.get("state") !== saved.state) {
    // The reason only (no values), so a failed sign-in can be traced in the server log.
    console.warn(`[google] sign-in expired: ${!stateCookie ? "bad state" : !raw ? "no state cookie" : !saved ? "state cookie invalid or old" : !code ? "no code" : "state mismatch"}`);
    return go("/login?google=expired");
  }

  const ip = ipFromHeaders(request.headers);
  if (checkBlocked(ip)) return go("/login?google=busy");

  let person;
  try {
    person = await finishGoogleSignIn({ code, verifier: String(saved.verifier), nonce: String(saved.nonce) });
  } catch (err) {
    if (err instanceof GoogleAuthError) {
      const unverified = err.message.includes("verified");
      console.warn(`[google] sign-in refused: ${unverified ? "email not verified" : "nonce mismatch"}`);
      return go(`/login?google=${unverified ? "unverified" : "expired"}`);
    }
    logError("google-callback", err);
    return go("/login?google=failed");
  }

  let user;
  try {
    await connectDB();
    user =
      (await User.findOne({ googleId: person.googleId }).select("+googleId role isActive sessionVersion").lean()) ??
      (await User.findOne({ email: person.email }).select("+googleId role isActive sessionVersion").lean());
    if (user && !user.googleId && user.isActive !== false) {
      // First Google sign-in for an email account: Google has verified the email, so link them.
      await User.updateOne({ _id: user._id, googleId: { $exists: false } }, { $set: { googleId: person.googleId } });
    }
  } catch (err) {
    logError("google-callback", err);
    return go("/login?google=failed");
  }

  if (user) {
    if (user.isActive === false) return go("/login?google=disabled");
    if (checkAccount(ip, userIdentity(String(user._id)))) return go("/login?google=busy");
    await createSession(user);
    return go(saved.next || homeForRole(user.role));
  }

  // New here: finish sign-up first (account type, phone number, city…).
  const token = await signPurposeToken({ ...person, next: saved.next, type: saved.type }, "google-signup", GOOGLE_SIGNUP_TTL);
  const res = go("/signup/google");
  res.cookies.set(GOOGLE_SIGNUP_COOKIE, token, { ...cookieBase, path: "/", maxAge: GOOGLE_SIGNUP_TTL });
  return res;
}
