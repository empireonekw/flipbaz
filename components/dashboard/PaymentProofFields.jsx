"use client";

import { useState } from "react";
import { HowToPay, MethodPicker, PayTo, ProofInputs } from "./payment/LocalPayment";
import { formatPKR } from "@/lib/format";

/**
 * "How to pay + upload proof" for orders (new order and paying again after a
 * rejection): method cards, where to send (QR for JazzCash), steps, optional
 * transaction ID and the screenshot. Membership checkout uses the same pieces
 * in its own three-step layout (app/dashboard/membership/CheckoutForm.jsx).
 *
 * @param {Object} props
 * @param {Object[]} props.accounts           from lib/payments/accounts.js
 * @param {number} props.amount              PKR to pay
 * @param {Record<string,string>} props.errors
 * @param {Record<string,string>} [props.values]
 */
export default function PaymentProofFields({ accounts, amount, errors, values = {} }) {
  const [method, setMethod] = useState(values.method || accounts[0]?.method || null);
  const account = accounts.find((a) => a.method === method);

  if (!accounts.length) {
    return (
      <p className="rounded-xl border border-dashed border-line p-4 text-sm text-muted">
        Payment details aren&apos;t set up yet. Please contact support on WhatsApp to pay.
      </p>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2 text-sm font-semibold">How will you pay?</p>
        <MethodPicker accounts={accounts} method={method} onPick={setMethod} error={errors.method} />
      </div>

      {account && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-2xl bg-surface-2/70 p-5">
            <div className="flex items-center justify-between gap-4 border-b border-line pb-3">
              <span className="text-sm text-muted">Amount to send</span>
              <span className="text-2xl font-bold text-accent-600 dark:text-accent-400">{formatPKR(amount)}</span>
            </div>
            <div className="mt-4">
              <HowToPay account={account} amount={amount} />
            </div>
          </div>
          <PayTo account={account} />
        </div>
      )}

      <ProofInputs errors={errors} values={values} />
    </div>
  );
}
