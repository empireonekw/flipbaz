import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import ForgotForm from "./ForgotForm";
import Alert from "@/components/ui/Alert";
import { buttonClass } from "@/components/ui/Button";
import { whatsappDisplay, whatsappLink } from "@/lib/config";
import { emailEnabled } from "@/lib/email";
import { RESET_MINUTES } from "@/lib/auth/password-reset";

export const metadata = { title: "Reset your password" };

const HELP = whatsappLink("Hi Flip Baz, I need help resetting my password. My account email is: ");

/** The form, or WhatsApp support while no email account is set up (checked per request, not at build). */
async function Forgot() {
  await connection();
  if (emailEnabled()) {
    return (
      <>
        <p className="mb-8 text-muted">Enter the email you signed up with and we&apos;ll send you a link to choose a new one.</p>
        <ForgotForm minutes={RESET_MINUTES} whatsappHref={HELP} />
      </>
    );
  }
  return (
    <>
      <Alert tone="info">Message us on WhatsApp from the number on your account, and include the email you signed up with. We&apos;ll never ask for your old password.</Alert>
      <a href={HELP} target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: "primary", size: "lg", className: "mt-6 w-full" })}>
        WhatsApp {whatsappDisplay()}
      </a>
    </>
  );
}

/** /forgot-password: email a one-time link to choose a new password (lib/auth/password-reset.js). */
export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="mb-2 font-display text-4xl font-normal tracking-tight sm:text-5xl">Forgot your password?</h1>
      <Suspense fallback={<div className="mt-8 h-48 animate-pulse rounded-2xl bg-surface-2" />}>
        <Forgot />
      </Suspense>
      <p className="mt-8 text-center text-sm text-muted">
        Remembered it?{" "}
        <Link href="/login" className="font-semibold text-brand-700 underline-offset-4 hover:underline dark:text-brand-400">
          Back to log in
        </Link>
      </p>
    </>
  );
}
