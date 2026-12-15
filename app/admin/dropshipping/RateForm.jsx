"use client";

import { startTransition, useActionState } from "react";
import { inputClass } from "@/components/ui/Field";
import { saveRateAction } from "./actions";

/**
 * Dollar rate (Rs per $1) used to price dollar products in the inventory and
 * for the buyers' Rs/$ switch. Saving also refreshes every published product.
 * @param {{ rate: number, inInventory: number }} props
 */
export default function RateForm({ rate, inInventory }) {
  const [state, formAction, pending] = useActionState(saveRateAction, {});

  function submit(e) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => formAction(fd));
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-surface p-4">
      <label className="text-sm font-medium">
        <span className="mb-1 block">Dollar rate: Rs for $1</span>
        <input name="rate" inputMode="decimal" defaultValue={rate} required className={`${inputClass} w-32`} />
      </label>
      <button type="submit" disabled={pending} className="h-11 rounded-xl bg-plum-900 px-4 text-sm font-semibold text-white hover:bg-plum-800 disabled:opacity-50 dark:bg-plum-300 dark:text-plum-950">
        {pending ? "Updating…" : "Save & update inventory"}
      </button>
      <p className="min-w-0 flex-1 text-sm text-muted">
        {state.ok || state.error ? (
          <span role={state.error ? "alert" : "status"} className={state.error ? "font-medium text-red-600 dark:text-red-400" : "font-medium text-plum-700 dark:text-plum-300"}>
            {state.ok ?? state.error}
          </span>
        ) : (
          <>Live products show in buyers&apos; Inventory ({inInventory} now), priced in rupees at this rate. Buyers can switch prices between Rs and $.</>
        )}
      </p>
    </form>
  );
}
