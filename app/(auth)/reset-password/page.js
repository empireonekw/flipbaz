import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import ResetForm, { LinkExpired } from "./ResetForm";
import { isResetLinkValid } from "@/lib/auth/password-reset";

// no-referrer: the address holds the secret link, so it's never passed on to another page.
export const metadata = { title: "Choose a new password", robots: { index: false }, referrer: "no-referrer" };

async function Reset({ searchParams }) {
  const { token } = await searchParams;
  await connection(); // the check compares the link's expiry with the time now
  return (await isResetLinkValid(token)) ? <ResetForm token={token} /> : <LinkExpired />;
}

/** /reset-password?token=…: opened from the "Reset your password" email. */
export default function ResetPasswordPage({ searchParams }) {
  return (
    <>
      <h1 className="font-display text-4xl font-normal tracking-tight sm:text-5xl">Choose a new password</h1>
      <p className="mt-2 text-muted">You&apos;ll be signed out on all your devices, then you can log in with the new one.</p>
      <div className="mt-8">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-surface-2" />}>
          <Reset searchParams={searchParams} />
        </Suspense>
      </div>
      <p className="mt-8 text-center text-sm text-muted">
        <Link href="/login" className="font-semibold text-brand-700 underline-offset-4 hover:underline dark:text-brand-400">
          Back to log in
        </Link>
      </p>
    </>
  );
}
