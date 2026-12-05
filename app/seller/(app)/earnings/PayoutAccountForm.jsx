"use client";

import { useActionState, useState } from "react";
import { savePayoutAccountAction } from "../actions";
import Field from "@/components/ui/Field";
import Alert from "@/components/ui/Alert";
import SubmitButton from "@/components/ui/SubmitButton";

const METHODS = [
  ["JAZZCASH", "JazzCash"],
  ["EASYPAISA", "EasyPaisa"],
  ["BANK_TRANSFER", "Bank transfer"],
];

/**
 * Where Flip Baz sends the seller's earnings.
 * @param {{ account: { method?: string, accountTitle?: string, accountNumber?: string, bankName?: string } | null }} props
 */
export default function PayoutAccountForm({ account }) {
  const [state, formAction] = useActionState(savePayoutAccountAction, {});
  const v = state.values ?? account ?? {};
  const errors = state.errors ?? {};
  const [method, setMethod] = useState(v.method || "JAZZCASH");

  return (
    <form action={formAction} className="space-y-4">
      {state.ok && <Alert tone="success">{state.ok}</Alert>}
      {state.error && <Alert tone="error">{state.error}</Alert>}
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Paid by</legend>
        <div className="flex flex-wrap gap-2">
          {METHODS.map(([value, label]) => (
            <label
              key={value}
              className="flex flex-1 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg border border-line px-3 py-2 text-sm has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50 has-[:checked]:font-semibold dark:has-[:checked]:bg-brand-950/50"
            >
              <input type="radio" name="method" value={value} checked={method === value} onChange={() => setMethod(value)} className="sr-only" />
              {label}
            </label>
          ))}
        </div>
        {errors.method && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.method}</p>}
      </fieldset>
      <Field label="Account holder's name" name="accountTitle" defaultValue={v.accountTitle} error={errors.accountTitle} autoComplete="name" />
      <Field
        label={method === "BANK_TRANSFER" ? "IBAN or account number" : "Mobile account number"}
        name="accountNumber"
        defaultValue={v.accountNumber}
        error={errors.accountNumber}
        inputMode={method === "BANK_TRANSFER" ? "text" : "numeric"}
        placeholder={method === "BANK_TRANSFER" ? "PK36SCBL0000001123456702" : "03001234567"}
      />
      {method === "BANK_TRANSFER" && <Field label="Bank name" name="bankName" defaultValue={v.bankName} error={errors.bankName} placeholder="e.g. Meezan Bank" />}
      <SubmitButton size="md" pendingText="Saving…">
        Save payout account
      </SubmitButton>
    </form>
  );
}
