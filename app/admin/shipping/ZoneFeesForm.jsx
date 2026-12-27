"use client";

import { startTransition, useActionState } from "react";
import { useHydrated } from "@/components/ui/useHydrated";
import Alert from "@/components/ui/Alert";
import Field from "@/components/ui/Field";
import { buttonClass } from "@/components/ui/Button";
import { SHIPPING_ZONES } from "@/lib/shipping";
import { saveZoneFeesAction } from "./actions";

/** @param {{ fees: Record<string, number> }} props */
export default function ZoneFeesForm({ fees }) {
  const [state, formAction, isPending] = useActionState(saveZoneFeesAction, {});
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
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Object.entries(SHIPPING_ZONES).map(([key, z]) => (
          <Field
            key={key}
            label={`${z.label}, Rs`}
            name={key}
            inputMode="numeric"
            defaultValue={state.values?.[key] ?? fees[key]}
            hint={z.countries.length > 3 ? `${z.countries.slice(0, 3).join(", ")} and ${z.countries.length - 3} more` : z.countries.join(", ")}
            error={state.errors?.[key]}
          />
        ))}
      </div>
      <button type="submit" disabled={!hydrated || isPending} className={buttonClass()}>
        {isPending ? "Saving…" : "Save prices"}
      </button>
    </form>
  );
}
