"use client";

import { useActionState, useRef, useState } from "react";
import Link from "next/link";
import { submitMembershipPaymentAction } from "./actions";
import { HowToPay, MethodPicker, PayTo, ProofInputs, StepTitle } from "@/components/dashboard/payment/LocalPayment";
import SubmitButton from "@/components/ui/SubmitButton";
import Alert from "@/components/ui/Alert";
import { formatPKR } from "@/lib/format";
import { hasRegularPrice, planSavingPercent } from "@/lib/pricing";

/** Gently bring the next step into view once it has rendered. */
function scrollSoon(ref) {
  setTimeout(() => ref.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
}

/**
 * Membership checkout in three steps, each shown after the one before:
 *   1. How do you want to pay? (Bank transfer / JazzCash)
 *   2. Choose your plan
 *   3. Send the payment (order summary, account details / QR, steps), attach
 *      the screenshot and submit. An admin checks it in Admin → Payments and
 *      approving it turns the plan on.
 * @param {{ plans: Object[], accounts: Object[], defaultPlanId?: string, buyer: { name: string, email: string } }} props
 */
export default function CheckoutForm({ plans, accounts, defaultPlanId, buyer }) {
  const [state, formAction] = useActionState(submitMembershipPaymentAction, {});
  const errors = state.errors ?? {};
  const values = state.values ?? {};

  const [method, setMethod] = useState(values.method || null);
  const [planId, setPlanId] = useState(values.planId || defaultPlanId || null);
  // The answer the screenshot was picked under: after an error the file box
  // starts empty again (it remounts), so the button locks until a new pick.
  const [fileFor, setFileFor] = useState(null);
  const hasFile = fileFor === state;
  const step2 = useRef(null);
  const step3 = useRef(null);

  const account = accounts.find((a) => a.method === method);
  const plan = plans.find((p) => p._id === planId);
  const base = plans.find((p) => p.months === 1)?.pricePerMonth;

  if (!accounts.length) {
    return (
      <p className="rounded-xl border border-dashed border-line p-4 text-sm text-muted">
        Payment details aren&apos;t set up yet. Please contact support on WhatsApp to pay.
      </p>
    );
  }

  return (
    <form action={formAction} className="space-y-6" noValidate>
      {state.message && <Alert tone="error">{state.message}</Alert>}

      <section aria-labelledby="step-method" className="rounded-[1.5rem] border border-line bg-surface p-5 sm:p-6">
        <StepTitle n={1} id="step-method">How do you want to pay?</StepTitle>
        <div className="mt-5">
          <MethodPicker
            accounts={accounts}
            method={method}
            error={errors.method}
            onPick={(m) => {
              setMethod(m);
              if (!method) scrollSoon(plan ? step3 : step2);
            }}
          />
        </div>
      </section>

      {method && (
        <section ref={step2} aria-labelledby="step-plan" className="scroll-mt-24 rounded-[1.5rem] border border-line bg-surface p-5 sm:p-6">
          <StepTitle n={2} id="step-plan">Choose your plan</StepTitle>
          <div role="radiogroup" aria-label="Plan" className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {plans.map((p) => {
              const on = planId === p._id;
              const save = planSavingPercent(p, base);
              return (
                <label
                  key={p._id}
                  className={`relative flex cursor-pointer flex-col overflow-hidden rounded-2xl border-2 bg-surface p-4 pt-5 transition-colors ${
                    on ? "border-plum-700 ring-4 ring-plum-500/15 dark:border-plum-300" : "border-line hover:border-ink/30"
                  }`}
                >
                  <span aria-hidden="true" className={`absolute inset-x-0 top-0 h-1.5 ${p.isRecommended ? "bg-plum-900 dark:bg-plum-400" : "bg-plum-300 dark:bg-plum-700"}`} />
                  <input
                    type="radio"
                    name="planId"
                    value={p._id}
                    checked={on}
                    onChange={() => {
                      setPlanId(p._id);
                      if (!planId) scrollSoon(step3);
                    }}
                    className="sr-only"
                  />
                  <span className={`text-xs font-bold uppercase tracking-wider ${p.isRecommended ? "text-plum-900 dark:text-plum-200" : "text-plum-600 dark:text-plum-300"}`}>
                    {p.name}
                    {p.isRecommended ? " · Popular" : ""}
                  </span>
                  <span className="mt-2 flex flex-wrap items-baseline gap-x-2">
                    <span className="text-2xl font-bold tracking-tight">{formatPKR(p.totalPrice)}</span>
                    {hasRegularPrice(p) && (
                      <s className="text-sm text-muted">
                        <span className="sr-only">Regular price </span>
                        {formatPKR(p.regularPrice)}
                      </s>
                    )}
                  </span>
                  <span className="mt-1 text-sm text-muted">
                    {p.months} {p.months === 1 ? "month" : "months"} · {formatPKR(p.pricePerMonth)}/month
                  </span>
                  {save > 0 && (
                    <span className="mt-3 inline-flex w-fit rounded-full bg-plum-50 px-2.5 py-0.5 text-xs font-semibold text-plum-800 dark:bg-plum-900 dark:text-plum-200">
                      Save {save}%
                    </span>
                  )}
                </label>
              );
            })}
          </div>
          {errors.planId && <p className="mt-1.5 text-sm font-medium text-red-600 dark:text-red-400">{errors.planId}</p>}
        </section>
      )}

      {account && plan && (
        <section ref={step3} aria-labelledby="step-pay" className="scroll-mt-24 rounded-[1.5rem] border border-line bg-surface p-5 sm:p-6">
          <StepTitle n={3} id="step-pay">Send the payment, then attach the screenshot</StepTitle>
          <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-2xl bg-surface-2/70 p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">Your order</p>
              <dl className="mt-3 divide-y divide-line text-sm">
                {[
                  ["Name", buyer.name],
                  ["Email", buyer.email],
                  ["Plan", `${plan.name} (${plan.months} ${plan.months === 1 ? "month" : "months"})`],
                  ["Method", account.label],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 py-2.5">
                    <dt className="text-muted">{k}</dt>
                    <dd className="min-w-0 break-all text-right font-medium">{v}</dd>
                  </div>
                ))}
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="text-muted">Amount to send</dt>
                  <dd className="text-2xl font-bold text-plum-700 dark:text-plum-300">{formatPKR(plan.totalPrice)}</dd>
                </div>
              </dl>
              <div className="mt-4 border-t border-line pt-4">
                <HowToPay account={account} amount={plan.totalPrice} />
              </div>
            </div>
            <PayTo account={account} />
          </div>

          <div className="mt-6">
            <ProofInputs key={JSON.stringify(state)} errors={errors} values={values} onFile={(has) => setFileFor(has ? state : null)} />
          </div>

          <SubmitButton variant="accent" size="lg" pendingText="Uploading…" disabled={!hasFile} className="mt-6 w-full">
            Submit payment of {formatPKR(plan.totalPrice)}
          </SubmitButton>
          <p className="mt-3 text-center text-xs text-muted">
            We check your payment and turn your plan on, usually within a few working hours. By paying you agree to our{" "}
            <Link href="/terms" target="_blank" className="underline underline-offset-2 hover:text-ink">Terms</Link>,{" "}
            <Link href="/refund-policy" target="_blank" className="underline underline-offset-2 hover:text-ink">Refund Policy</Link> and{" "}
            <Link href="/cancellation-policy" target="_blank" className="underline underline-offset-2 hover:text-ink">Cancellation Policy</Link>.
          </p>
        </section>
      )}
    </form>
  );
}
