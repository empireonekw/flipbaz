"use client";

import { useActionState } from "react";
import { markRefundedAction } from "../actions";
import Alert from "@/components/ui/Alert";
import { inputClass } from "@/components/ui/Field";
import SubmitButton from "@/components/ui/SubmitButton";

/**
 * "Mark as refunded" for a cancelled order the buyer already paid for. Send
 * the money first (JazzCash, EasyPaisa or bank), then record it here.
 * @param {{ orderId: string }} props
 */
export default function RefundForm({ orderId }) {
  const [state, formAction] = useActionState(markRefundedAction, {});
  if (state.ok) return <Alert tone="success">{state.ok}</Alert>;
  return (
    <form action={formAction} className="space-y-3">
      {state.error && <Alert tone="error">{state.error}</Alert>}
      <input type="hidden" name="orderId" value={orderId} />
      <div>
        <label htmlFor={`refund-note-${orderId}`} className="mb-1 block text-sm font-medium">
          How it was refunded <span className="font-normal text-muted">(the buyer sees this)</span>
        </label>
        <input id={`refund-note-${orderId}`} name="note" maxLength={300} placeholder="e.g. JazzCash, txn 8741236590" className={inputClass} />
      </div>
      <SubmitButton size="md" pendingText="Saving…">
        Mark as refunded
      </SubmitButton>
    </form>
  );
}
