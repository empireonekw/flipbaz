"use client";

import { useActionState, useState } from "react";
import { respondToOrderAction } from "../../actions";
import Alert from "@/components/ui/Alert";
import { inputClass } from "@/components/ui/Field";
import SubmitButton from "@/components/ui/SubmitButton";

/**
 * A new paid order: the seller confirms they will fulfil it, or declines with
 * a reason (the order is cancelled and Flip Baz refunds the buyer).
 * @param {{ orderId: string }} props
 */
export default function OrderResponse({ orderId }) {
  const [state, formAction] = useActionState(respondToOrderAction, {});
  const [declining, setDeclining] = useState(false);
  if (state.ok) return <Alert tone="success">{state.ok}</Alert>;

  return (
    <div className="space-y-3">
      {state.error && <Alert tone="error">{state.error}</Alert>}
      <p className="text-sm text-muted">The buyer has paid Flip Baz. Confirm you can make and ship this order, or decline it if you can&apos;t.</p>

      {!declining ? (
        <div className="flex flex-wrap gap-2">
          <form action={formAction}>
            <input type="hidden" name="orderId" value={orderId} />
            <input type="hidden" name="decision" value="confirm" />
            <SubmitButton size="md" pendingText="Confirming…">
              Confirm order
            </SubmitButton>
          </form>
          <button type="button" onClick={() => setDeclining(true)} className="inline-flex h-11 items-center rounded-lg border border-line px-4 text-sm font-medium text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950/40">
            Decline…
          </button>
        </div>
      ) : (
        <form action={formAction} className="space-y-3 rounded-xl border border-red-200 p-3 dark:border-red-900">
          <input type="hidden" name="orderId" value={orderId} />
          <input type="hidden" name="decision" value="decline" />
          <div>
            <label htmlFor="decline-reason" className="mb-1 block text-sm font-medium">
              Why can&apos;t you fulfil it?
            </label>
            <textarea id="decline-reason" name="reason" rows={2} required minLength={5} maxLength={500} defaultValue={state.reason} placeholder="e.g. Out of stock in size XL" className={inputClass} />
            <p className="mt-1 text-xs text-muted">The order will be cancelled and the buyer refunded. Declining often hurts your standing with buyers.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <SubmitButton variant="danger" size="md" pendingText="Declining…">
              Decline order
            </SubmitButton>
            <button type="button" onClick={() => setDeclining(false)} className="inline-flex h-11 items-center rounded-lg px-4 text-sm font-medium text-muted hover:text-ink">
              Back
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
