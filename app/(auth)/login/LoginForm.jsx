"use client";

import { useActionState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { loginAction } from "../actions";
import Field from "@/components/ui/Field";
import SubmitButton from "@/components/ui/SubmitButton";
import Alert from "@/components/ui/Alert";
import Captcha from "@/components/ui/Captcha";
import GoogleButton, { OrDivider } from "@/components/auth/GoogleButton";

/** Messages for /login?google=… after "Continue with Google" (codes only, never text from the URL). */
const GOOGLE_MESSAGES = {
  cancelled: "Google sign-in was cancelled. You can try again, or log in with your email.",
  expired: "That Google sign-in took too long or was opened in another tab. Please try again.",
  unverified: "Your Google account's email isn't verified, so we can't use it. Please log in with email instead.",
  disabled: "This account has been disabled. Please contact support.",
  busy: "Too many attempts from this network. Please wait a few minutes and try again.",
  failed: "We couldn't sign you in with Google just now. Please try again in a minute.",
  off: "Google sign-in isn't available right now. Please log in with your email.",
};

/**
 * Email + password login form wired to the `loginAction` Server Action, with
 * "Continue with Google" above it when that's set up.
 * @param {{ googleEnabled?: boolean }} props
 */
export default function LoginForm({ googleEnabled = false }) {
  const [state, formAction] = useActionState(loginAction, {});
  const params = useSearchParams();
  const next = params.get("next") ?? "";
  const googleMessage = GOOGLE_MESSAGES[params.get("google") ?? ""];
  const errors = state.errors ?? {};

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {params.get("reset") === "done" && !state.message && <Alert tone="success">Your new password is saved. Log in with it now.</Alert>}
      {googleMessage && !state.message && <Alert tone="error">{googleMessage}</Alert>}
      {state.message && <Alert tone="error">{state.message}</Alert>}
      {googleEnabled && (
        <>
          <GoogleButton next={next} />
          <OrDivider text="or log in with email" />
        </>
      )}
      <input type="hidden" name="next" value={next} />
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={state.values?.email}
        error={errors.email}
      />
      <div>
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          error={errors.password}
        />
        <div className="mt-2 text-right">
          <Link href="/forgot-password" className="text-sm font-medium text-brand-700 underline-offset-4 hover:underline dark:text-brand-400">
            Forgot password?
          </Link>
        </div>
      </div>
      <Captcha resetKey={state} error={errors.captcha} />
      <SubmitButton className="w-full" pendingText="Logging in…">
        Log in
      </SubmitButton>
    </form>
  );
}
