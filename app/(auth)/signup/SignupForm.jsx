"use client";

import { startTransition, useActionState, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { signupAction } from "../actions";
import Field from "@/components/ui/Field";
import { buttonClass } from "@/components/ui/Button";
import Alert from "@/components/ui/Alert";

/** The two account types offered at sign-up. */
const ACCOUNT_TYPES = [
  {
    value: "BUYER",
    title: "Buyer",
    body: "Sell our products on your own store (Daraz, Shopify, Etsy…). We ship to your customers.",
  },
  {
    value: "SELLER",
    title: "Seller",
    body: "List your own products on Flip Baz. Buyers order them and you ship. Free for now.",
  },
];

/**
 * Sign-up form wired to the `signupAction` Server Action. Starts with the
 * account type (Buyer or Seller, `?type=seller` preselects Seller); sellers
 * also give their shop name. Their identity check (ID photos + live selfie)
 * comes later, before their first listing (/seller/verify). Submitted through
 * startTransition rather than <form action>, so nothing is wiped after an error.
 */
export default function SignupForm() {
  const [state, formAction, isPending] = useActionState(signupAction, {});
  const busy = isPending;
  const params = useSearchParams();
  const next = params.get("next") ?? "";
  const errors = state.errors ?? {};
  const v = state.values ?? {};
  const [type, setType] = useState(() => (params.get("type") === "seller" ? "SELLER" : "BUYER"));
  const isSeller = type === "SELLER";

  function onSubmit(e) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => formAction(fd));
  }

  return (
    <form onSubmit={onSubmit} method="post" className="space-y-5" noValidate>
      {state.message && <Alert tone="error">{state.message}</Alert>}
      {Object.keys(errors).length > 0 && (
        <Alert tone="error">Please fix the highlighted fields.</Alert>
      )}
      <input type="hidden" name="next" value={next} />

      <fieldset>
        <legend className="text-sm font-medium">I want to join as</legend>
        <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {ACCOUNT_TYPES.map((t) => (
            <label
              key={t.value}
              className={`flex cursor-pointer gap-3 rounded-xl border p-4 transition-colors focus-within:ring-2 focus-within:ring-brand-500 ${
                type === t.value ? "border-ink bg-surface" : "border-line hover:bg-surface-2"
              }`}
            >
              <input
                type="radio"
                name="accountType"
                value={t.value}
                checked={type === t.value}
                onChange={() => setType(t.value)}
                className="mt-1 h-4 w-4 shrink-0 accent-brand-700"
              />
              <span>
                <span className="block font-semibold">{t.title}</span>
                <span className="mt-0.5 block text-sm text-muted">{t.body}</span>
              </span>
            </label>
          ))}
        </div>
        {errors.accountType && <p className="mt-1.5 text-sm font-medium text-red-600 dark:text-red-400">{errors.accountType}</p>}
      </fieldset>

      <Field label="Full name" name="name" autoComplete="name" required defaultValue={v.name} error={errors.name} />
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={v.email}
        error={errors.email}
      />
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field
          label="Mobile number"
          name="phone"
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          placeholder="0300 1234567"
          required
          defaultValue={v.phone}
          error={errors.phone}
        />
        <Field
          label="WhatsApp (optional)"
          name="whatsapp"
          type="tel"
          inputMode="tel"
          placeholder="Same as mobile"
          defaultValue={v.whatsapp}
          error={errors.whatsapp}
        />
      </div>
      <Field label="City" name="city" autoComplete="address-level2" required defaultValue={v.city} error={errors.city} />
      {isSeller && (
        <Field
          label="Shop or business name"
          name="storeName"
          autoComplete="organization"
          required
          placeholder="e.g. Bahawalpur Leather Works"
          hint="Shown to buyers on your products"
          defaultValue={v.storeName}
          error={errors.storeName}
        />
      )}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          hint="At least 8 characters"
          error={errors.password}
        />
        <Field
          label="Confirm password"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          error={errors.confirmPassword}
        />
      </div>
      <div>
        <label className="flex items-start gap-3 text-sm text-muted">
          <input
            type="checkbox"
            name="terms"
            required
            defaultChecked={v.terms === "on"}
            aria-invalid={errors.terms ? true : undefined}
            className="mt-0.5 h-5 w-5 shrink-0 rounded border-line accent-brand-700"
          />
          <span>
            I agree to the{" "}
            <Link href="/terms" className="font-medium text-brand-700 underline dark:text-brand-400">
              terms
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="font-medium text-brand-700 underline dark:text-brand-400">
              privacy policy
            </Link>
            .
          </span>
        </label>
        {errors.terms && <p className="mt-1.5 text-sm font-medium text-red-600 dark:text-red-400">{errors.terms}</p>}
      </div>
      <button type="submit" disabled={busy} aria-disabled={busy} className={buttonClass({ size: "lg", className: "w-full" })}>
        {isPending ? "Creating your account…" : isSeller ? "Create seller account" : "Create buyer account"}
      </button>
    </form>
  );
}
