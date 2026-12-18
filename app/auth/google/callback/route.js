import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models";
import {
  GOOGLE_SIGNUP_COOKIE,
  GOOGLE_SIGNUP_TTL,
  GOOGLE_STATE_COOKIE,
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
  const go = (path) => {
    const res = NextResponse.redirect(new URL(path, url));
    res.cookies.set(GOOGLE_STATE_COOKIE, "", { ...cookieBase, path: "/auth/google", maxAge: 0 });
    res.headers.set("Cache-Control", "no-store");
    return res;
  };
  if (!googleEnabled()) return go("/login?google=off");
  if (url.searchParams.get("error")) return go("/login?google=cancelled");

  const saved = await verifyPurposeToken(request.cookies.get(GOOGLE_STATE_COOKIE)?.value, "google-login");
  const code = url.searchParams.get("code");
  if (!saved || !code || url.searchParams.get("state") !== saved.state) return go("/login?google=expired");

  const ip = ipFromHeaders(request.headers);
  if (checkBlocked(ip)) return go("/login?google=busy");

  let person;
  try {
    person = await finishGoogleSignIn({ code, verifier: String(saved.verifier), nonce: String(saved.nonce) });
  } catch (err) {
    if (err instanceof GoogleAuthError) return go(`/login?google=${err.message.includes("verified") ? "unverified" : "expired"}`);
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
