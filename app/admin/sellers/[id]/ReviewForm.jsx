"use client";

import { startTransition, useActionState, useState } from "react";
import Alert from "@/components/ui/Alert";
import Field from "@/components/ui/Field";
import { buttonClass } from "@/components/ui/Button";
import { reviewSellerAction } from "../actions";

/**
 * Approve or reject a seller's CNIC + selfie. Rejecting needs a reason (the
 * seller sees it and sends new photos).
 * @param {{ userId: string }} props
 */
export default function ReviewForm({ userId }) {
  const [state, formAction, isPending] = useActionState(reviewSellerAction, {});
  const [decision, setDecision] = useState("");

  function submit(e, approve) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget.form);
    fd.set("approve", approve ? "true" : "false");
    setDecision(approve ? "approve" : "reject");
    startTransition(() => formAction(fd));
  }

  return (
    <form method="post" className="space-y-4" noValidate onSubmit={(e) => e.preventDefault()}>
      {state.error && <Alert tone="error">{state.error}</Alert>}
      <input type="hidden" name="userId" value={userId} />
      <Field
        as="textarea"
        label="Reason (required to reject, shown to the seller)"
        name="note"
        rows={2}
        maxLength={500}
        placeholder="e.g. CNIC back photo is blurry, please retake it in good light"
      />
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={isPending} onClick={(e) => submit(e, true)} className={buttonClass({ size: "md" })}>
          {isPending && decision === "approve" ? "Approving…" : "Approve seller"}
        </button>
        <button type="submit" disabled={isPending} onClick={(e) => submit(e, false)} className={buttonClass({ size: "md", variant: "danger" })}>
          {isPending && decision === "reject" ? "Rejecting…" : "Reject"}
        </button>
      </div>
    </form>
  );
}
