"use client";

import { startTransition, useActionState } from "react";
import { useHydrated } from "@/components/ui/useHydrated";
import Alert from "@/components/ui/Alert";
import { buttonClass } from "@/components/ui/Button";
import ShippingFields from "./ShippingFields";

/**
 * Shipping for a SELLER's whole shop. Used by the seller, and by admins (with `sellerId`).
 * @param {{ action: Function, rule: Object | null, fees: Record<string, number>, sellerId?: string }} props
 */
export default function ShopShippingForm({ action, rule, fees, sellerId }) {
  const [state, formAction, isPending] = useActionState(action, {});
  const hydrated = useHydrated();
  return (
    <form
      method="post"
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => formAction(fd));
      }}
    >
      {state.error && <Alert tone="error">{state.error}</Alert>}
      {state.errors && <Alert tone="error">Please fix the highlighted fields.</Alert>}
      {state.ok && <Alert tone="success">{state.ok}</Alert>}
      {sellerId && <input type="hidden" name="sellerId" value={sellerId} />}
      <ShippingFields rule={rule} fees={fees} errors={state.errors} seller />
      <button type="submit" disabled={!hydrated || isPending} className={buttonClass()}>
        {isPending ? "Saving…" : "Save shipping"}
      </button>
    </form>
  );
}
