import { Suspense } from "react";
import Link from "next/link";
import SignupForm from "./SignupForm";

export const metadata = { title: "Create your account" };

export default function SignupPage() {
  return (
    <>
      <h1 className="font-display text-4xl font-normal tracking-tight sm:text-5xl">Create your Flip Baz account</h1>
      <p className="mt-2 text-muted">Buy from our catalog for your own stores, or list your own products for our buyers.</p>
      <div className="mt-8">
        <Suspense fallback={<div className="h-[36rem] animate-pulse rounded-2xl bg-surface-2" />}>
          <SignupForm />
        </Suspense>
      </div>
      <p className="mt-8 text-center text-sm text-muted">
        Already a member?{" "}
        <Link href="/login" className="font-semibold text-brand-700 underline-offset-4 hover:underline dark:text-brand-400">
          Log in
        </Link>
      </p>
    </>
  );
}
