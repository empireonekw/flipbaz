import { Suspense } from "react";
import Link from "next/link";
import SignupForm from "./SignupForm";
import { googleEnabled } from "@/lib/auth/google";

export const metadata = { title: "Create your account" };

export default function SignupPage() {
  return (
    <div className="rounded-[2rem] border border-line bg-surface px-5 py-8 shadow-[0_20px_60px_-30px_rgb(20_33_61/0.25)] sm:px-8 sm:py-10">
      <div className="text-center">
        <h1 className="font-display text-3xl font-normal tracking-tight sm:text-4xl">Create your Flip Baz account</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted">
          About a minute to finish. Buyers pick a membership plan next; sellers list for free.
        </p>
      </div>
      <div className="mt-8">
        <Suspense fallback={<div className="h-[40rem] animate-pulse rounded-2xl bg-surface-2" />}>
          <SignupForm googleEnabled={googleEnabled()} />
        </Suspense>
      </div>
      <p className="mt-6 text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-brand-700 underline-offset-4 hover:underline dark:text-brand-400">
          Log in
        </Link>
      </p>
    </div>
  );
}
