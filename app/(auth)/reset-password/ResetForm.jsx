"use client";

import { useActionState } from "react";
import Link from "next/link";
import { resetPasswordAction } from "../actions";
import NewPasswordField from "@/components/auth/NewPasswordField";
import Alert from "@/components/ui/Alert";
import { buttonClass } from "@/components/ui/Button";
import SubmitButton from "@/components/ui/SubmitButton";

/**
 * Choose the new password.
 * @param {{ token: string }} props  from the emailed link
 */
export default function ResetForm({ token }) {
  const [state, formAction] = useActionState(resetPasswordAction, {});
  const errors = state.errors ?? {};
  if (state.expired) return <LinkExpired />;
  return (
    <form action={formAction} className="space-y-5" noValidate>
      {state.message && <Alert tone="error">{state.message}</Alert>}
      <input type="hidden" name="token" value={token} />
      <NewPasswordField label="New password" name="newPassword" hint="At least 8 characters." error={errors.newPassword} />
      <NewPasswordField label="Type it again" name="confirmPassword" error={errors.confirmPassword} />
      <SubmitButton className="w-full" pendingText="Saving…">
        Save new password
      </SubmitButton>
    </form>
  );
}

/** The link was used, replaced by a newer one, or is too old. */
export function LinkExpired() {
  return (
    <>
      <Alert tone="error">This link has expired or was already used. Links work once, and asking for a new one cancels the old one.</Alert>
      <Link href="/forgot-password" className={buttonClass({ size: "lg", className: "mt-6 w-full" })}>
        Send me a new link
      </Link>
    </>
  );
}
