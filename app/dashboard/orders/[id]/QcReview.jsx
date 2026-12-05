"use client";

import { useActionState, useState } from "react";
import Alert from "@/components/ui/Alert";
import { buttonClass } from "@/components/ui/Button";
import { qcDecisionAction } from "../actions";

/**
 * The buyer's answer to the quality-check video: approve it so it ships, or
 * ask for a remake with what to fix (it goes back to production at no cost).
 * @param {{ orderId: string }} props
 */
export default function QcReview({ orderId }) {
  const [state, formAction, isPending] = useActionState(qcDecisionAction, {});
  const [remake, setRemake] = useState(false);

  if (state.ok) return <Alert tone="success">{state.ok}</Alert>;

  return (
    <form action={formAction} className="space-y-3">
      {state.error && <Alert tone="error">{state.error}</Alert>}
      <input type="hidden" name="orderId" value={orderId} />
      {remake ? (
        <>
          <label htmlFor={`qc-note-${orderId}`} className="block text-sm font-medium">
            What should be fixed?
          </label>
          <textarea
            id={`qc-note-${orderId}`}
            name="note"
            rows={3}
            required
            minLength={5}
            maxLength={500}
            placeholder="e.g. The stitching on the left strap is loose"
            className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
          <div className="flex flex-wrap gap-2">
            <button type="submit" name="decision" value="remake" disabled={isPending} className={buttonClass({ size: "md" })}>
              {isPending ? "Sending…" : "Ask for a remake"}
            </button>
            <button type="button" onClick={() => setRemake(false)} disabled={isPending} className={buttonClass({ variant: "outline", size: "md" })}>
              Back
            </button>
          </div>
          <p className="text-xs text-muted">No new payment: it goes back to production and you get a new video.</p>
        </>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="submit" name="decision" value="approve" disabled={isPending} className={buttonClass({ size: "md" })}>
            {isPending ? "Saving…" : "Approve, ship it"}
          </button>
          <button type="button" onClick={() => setRemake(true)} disabled={isPending} className={buttonClass({ variant: "outline", size: "md" })}>
            Not right, remake it
          </button>
        </div>
      )}
    </form>
  );
}
