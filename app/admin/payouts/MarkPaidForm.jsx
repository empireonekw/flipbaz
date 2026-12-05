"use client";

import { useActionState } from "react";
import { markSellerPaidAction } from "./actions";
import Alert from "@/components/ui/Alert";
import { inputClass } from "@/components/ui/Field";
import SubmitButton from "@/components/ui/SubmitButton";

/**
 * Send the money first (JazzCash / EasyPaisa / bank), then record it here
 * with the transaction reference.
 * @param {{ sellerId: string, disabled?: boolean }} props
 */
export default function MarkPaidForm({ sellerId, disabled = false }) {
  const [state, formAction] = useActionState(markSellerPaidAction, {});
  if (state.ok) return <Alert tone="success">{state.ok}</Alert>;
  return (
    <form action={formAction} className="space-y-2">
      {state.error && <Alert tone="error">{state.error}</Alert>}
      <input type="hidden" name="sellerId" value={sellerId} />
      <label htmlFor={`ref-${sellerId}`} className="block text-sm font-medium">
        Transaction ID / reference
      </label>
      <input id={`ref-${sellerId}`} name="reference" required minLength={3} maxLength={80} placeholder="e.g. 8741236590" className={inputClass} disabled={disabled} />
      <input name="note" maxLength={300} placeholder="Note (optional)" aria-label="Note (optional)" className={inputClass} disabled={disabled} />
      <SubmitButton size="md" pendingText="Saving…" disabled={disabled}>
        Mark as paid
      </SubmitButton>
    </form>
  );
}
