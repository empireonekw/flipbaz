"use client";

import { useActionState } from "react";
import { reviewProductAction } from "./actions";
import Alert from "@/components/ui/Alert";
import { inputClass } from "@/components/ui/Field";
import SubmitButton from "@/components/ui/SubmitButton";

/**
 * Approve / reject one seller product. A reason is required to reject; the
 * seller sees it on their product page.
 * @param {{ productId: string }} props
 */
export default function ProductReviewForm({ productId }) {
  const [state, formAction] = useActionState(reviewProductAction, {});
  if (state.ok) return <Alert tone="success">{state.ok}</Alert>;
  return (
    <form action={formAction} className="space-y-3">
      {state.error && <Alert tone="error">{state.error}</Alert>}
      <input type="hidden" name="productId" value={productId} />
      <div>
        <label htmlFor={`note-${productId}`} className="mb-1 block text-sm font-medium">
          Note to seller <span className="font-normal text-muted">(required to reject)</span>
        </label>
        <textarea id={`note-${productId}`} name="note" rows={2} maxLength={500} placeholder="e.g. Photos are blurry, please add clear photos on a plain background." className={inputClass} />
      </div>
      <div className="flex flex-wrap gap-2">
        <SubmitButton name="decision" value="approve" size="md" pendingText="Saving…">
          Approve and publish
        </SubmitButton>
        <SubmitButton name="decision" value="reject" variant="danger" size="md" pendingText="Saving…">
          Reject
        </SubmitButton>
      </div>
    </form>
  );
}
