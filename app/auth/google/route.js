import { NextResponse } from "next/server";
import { GOOGLE_STATE_TTL, googleEnabled, googleStateCookie, startGoogleSignIn } from "@/lib/auth/google";
import { siteUrl } from "@/lib/site-url";
import { signPurposeToken } from "@/lib/auth/token";
import { safeNextPath } from "@/lib/validators/auth";
import { LIMITS } from "@/lib/security/config";
import { checkBlocked, checkLimit } from "@/lib/security/guard";
import { ipFromHeaders } from "@/lib/security/ip";

/**
 * GET /auth/google?next=/path&type=seller
 *
 * Start "Continue with Google": remember a fresh state, nonce and PKCE secret
 * in a short httpOnly cookie (one per attempt), then send the visitor to Google. `type` preselects
 * Buyer or Seller if they turn out to be new. See lib/auth/google.js.
 */
export async function GET(request) {
  const url = new URL(request.url);
  const toLogin = (code) => NextResponse.redirect(siteUrl(`/login?google=${code}`, request));
  if (!googleEnabled()) return toLogin("off");

  const ip = ipFromHeaders(request.headers);
  if (checkBlocked(ip) ?? checkLimit("google-ip", ip, LIMITS.loginPerIp)) return toLogin("busy");

  const type = url.searchParams.get("type");
  const { url: googleUrl, state, nonce, verifier } = startGoogleSignIn();
  const token = await signPurposeToken(
    {
      state,
      nonce,
      verifier,
      next: safeNextPath(url.searchParams.get("next")) ?? "",
      type: type === "seller" ? "SELLER" : type === "buyer" ? "BUYER" : "",
    },
    "google-login",
    GOOGLE_STATE_TTL
  );
  const res = NextResponse.redirect(googleUrl);
  // One cookie per attempt, named after its state: a second tab, or the link being
  // loaded twice (e.g. Cloudflare loading links ahead of a click), can't replace it.
  res.cookies.set(googleStateCookie(state), token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    // Lax: the cookie must come back when Google sends the visitor to our callback.
    sameSite: "lax",
    path: "/auth/google",
    maxAge: GOOGLE_STATE_TTL,
  });
  res.headers.set("Cache-Control", "no-store");
  return res;
}
