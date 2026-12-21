"use client";

import { useActionState } from "react";
import { forgotPasswordAction } from "../actions";
import Alert from "@/components/ui/Alert";
import Captcha from "@/components/ui/Captcha";
import Field from "@/components/ui/Field";
import SubmitButton from "@/components/ui/SubmitButton";

/**
 * Ask for the account's email and send the reset link. The answer is the same
 * whether or not the email has an account.
 * @param {{ minutes: number, whatsappHref: string }} props
 */
export default function ForgotForm({ minutes, whatsappHref }) {
  const [state, formAction] = useActionState(forgotPasswordAction, {});
  const errors = state.errors ?? {};

  if (state.sentTo) {
    return (
      <div role="status">
        <Alert tone="success">
          <p className="font-semibold">Check your email</p>
          <p className="mt-1">
            If <strong className="font-semibold [overflow-wrap:anywhere]">{state.sentTo}</strong> has a Flip Baz account, we&apos;ve sent a link to choose a new password. It works for {minutes} minutes.
          </p>
        </Alert>
        <p className="mt-5 text-sm leading-relaxed text-muted">
          Nothing after a few minutes? Look in your spam folder, and check it&apos;s the email you signed up with.{" "}
          <a href="/forgot-password" className="font-semibold text-brand-700 underline underline-offset-4 dark:text-brand-400">
            Try again
          </a>{" "}
          or{" "}
          <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand-700 underline underline-offset-4 dark:text-brand-400">
            message us on WhatsApp
          </a>
          .
        </p>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {state.message && <Alert tone="error">{state.message}</Alert>}
      <Field label="Email" name="email" type="email" autoComplete="email" inputMode="email" required defaultValue={state.values?.email} error={errors.email} />
      <Captcha resetKey={state} error={errors.captcha} />
      <SubmitButton className="w-full" pendingText="Sending…">
        Email me a reset link
      </SubmitButton>
    </form>
  );
}
