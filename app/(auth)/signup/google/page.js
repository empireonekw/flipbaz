import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import SignupForm from "../SignupForm";
import { GOOGLE_SIGNUP_COOKIE } from "@/lib/auth/google";
import { verifyPurposeToken } from "@/lib/auth/token";

export const metadata = { title: "Finish creating your account", robots: { index: false } };

/** The form, prefilled from the signed cookie the Google callback left. */
async function GoogleSignup() {
  const google = await verifyPurposeToken((await cookies()).get(GOOGLE_SIGNUP_COOKIE)?.value, "google-signup");
  if (!google?.email) redirect("/login?google=expired");
  return (
    <>
      <p className="mx-auto mt-2 max-w-sm text-center text-sm text-muted">
        You&apos;re signing up as <strong className="font-semibold text-ink">{String(google.email)}</strong>. Add your phone number and
        a few details to finish.
      </p>
      <div className="mt-8">
        <SignupForm
          google={{
            email: String(google.email),
            firstName: String(google.firstName ?? ""),
            lastName: String(google.lastName ?? ""),
            type: google.type === "SELLER" || google.type === "BUYER" ? google.type : undefined,
          }}
        />
      </div>
    </>
  );
}

/**
 * /signup/google: step two of "Continue with Google" for someone new. Google
 * has confirmed their name and email; we still need Buyer/Seller, a phone
 * number, country and city (and a shop name for sellers).
 */
export default function GoogleSignupPage() {
  return (
    <div className="rounded-[2rem] border border-line bg-surface px-5 py-8 shadow-[0_20px_60px_-30px_rgb(20_33_61/0.25)] sm:px-8 sm:py-10">
      <h1 className="text-center font-display text-3xl font-normal tracking-tight sm:text-4xl">Almost there</h1>
      <Suspense fallback={<div className="mt-8 h-[36rem] animate-pulse rounded-2xl bg-surface-2" />}>
        <GoogleSignup />
      </Suspense>
    </div>
  );
}
