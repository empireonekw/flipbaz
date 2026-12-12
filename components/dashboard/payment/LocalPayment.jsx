"use client";

import { useId, useState } from "react";
import Image from "next/image";
import CopyText from "@/components/dashboard/CopyText";
import { inputClass } from "@/components/ui/Field";
import { formatPKR } from "@/lib/format";

/**
 * Building blocks for local (Pakistan) payments: pick a method, see where to
 * send the money (with the JazzCash QR), follow the steps, attach proof.
 * Used by the membership checkout and by order payments.
 * Accounts come from lib/payments/accounts.js.
 */

const errorText = "mt-1.5 text-sm font-medium text-red-600 dark:text-red-400";

/** Numbered step heading: orange circle + title. */
export function StepTitle({ n, children, id }) {
  return (
    <h2 id={id} className="flex items-center gap-3 text-lg font-semibold tracking-tight">
      <span aria-hidden="true" className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-plum-900 text-sm font-bold text-white dark:bg-plum-500">
        {n}
      </span>
      {children}
    </h2>
  );
}

/** Small logo for a payment method. */
export function MethodLogo({ method, className = "h-10 w-10" }) {
  if (method === "JAZZCASH") {
    return (
      <span className={`relative inline-block shrink-0 ${className}`}>
        <Image src="/payments/jazzcash-mark.png" alt="" fill sizes="48px" className="object-contain" />
      </span>
    );
  }
  // Bank transfer: a plain bank glyph (not any bank's trademark).
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-xl bg-[#14213d] text-white ${className}`}>
      <svg viewBox="0 0 24 24" className="h-[60%] w-[60%]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 9.5 12 4l9 5.5" />
        <path d="M5 10v7M9.5 10v7M14.5 10v7M19 10v7" />
        <path d="M3 20h18" />
      </svg>
    </span>
  );
}

/**
 * Step 1: big tappable cards, one per method. Sends `method` as a hidden field.
 * @param {{ accounts: Object[], method: string|null, onPick: (m: string) => void, error?: string }} props
 */
export function MethodPicker({ accounts, method, onPick, error }) {
  return (
    <div>
      <input type="hidden" name="method" value={method ?? ""} />
      <div role="radiogroup" aria-label="Payment method" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {accounts.map((a) => {
          const on = method === a.method;
          return (
            <button
              key={a.method}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onPick(a.method)}
              className={`flex items-center gap-4 rounded-2xl border-2 bg-surface p-4 text-left transition-colors sm:p-5 ${
                on ? "border-plum-700 ring-4 ring-plum-500/15 dark:border-plum-300" : "border-line hover:border-ink/30"
              }`}
            >
              <MethodLogo method={a.method} className="h-11 w-11" />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{a.label}</span>
                <span className="block text-sm text-muted">{a.subtitle}</span>
              </span>
              <span
                aria-hidden="true"
                className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-plum-700 bg-plum-700 dark:border-plum-300 dark:bg-plum-300" : "border-line"}`}
              >
                {on && <span className="h-2 w-2 rounded-full bg-white" />}
              </span>
            </button>
          );
        })}
      </div>
      {error && <p className={errorText}>{error}</p>}
    </div>
  );
}

/** "Pay exactly {amount}" with the amount in bold orange. */
function withAmount(text, amount) {
  const parts = text.split("{amount}");
  return parts.map((p, i) => (
    <span key={i}>
      {p}
      {i < parts.length - 1 && <strong className="text-plum-700 dark:text-plum-300">{formatPKR(amount)}</strong>}
    </span>
  ));
}

/**
 * Numbered how-to-pay steps for the chosen method.
 * @param {{ account: Object, amount: number }} props
 */
export function HowToPay({ account, amount }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wider text-muted">How to pay</p>
      <ol className="mt-3 space-y-3 text-sm">
        {account.steps.map((s, i) => (
          <li key={i} className="flex gap-3">
            <span aria-hidden="true" className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-xs font-semibold">
              {i + 1}
            </span>
            <span className="pt-0.5 leading-relaxed">{withAmount(s, amount)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/**
 * Where to send the money: QR (JazzCash) and the account lines with Copy.
 * @param {{ account: Object }} props
 */
export function PayTo({ account }) {
  return (
    <div className="rounded-2xl bg-surface-2/70 p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">Send to ({account.label})</p>
        <MethodLogo method={account.method} className="h-8 w-8" />
      </div>
      {account.qr && (
        <div className="mt-4 text-center">
          <div className="mx-auto w-full max-w-[14rem] rounded-2xl border border-line bg-white p-3 shadow-sm">
            <Image
              src={account.qr}
              alt={`JazzCash QR code for ${account.payee}`}
              width={592}
              height={592}
              className="h-auto w-full [image-rendering:pixelated]"
              unoptimized
            />
          </div>
          <p className="mt-3 text-xs text-muted">Scan with the JazzCash app (or any Raast banking app)</p>
          <a
            href={account.qr}
            download="flipbaz-jazzcash-qr.png"
            className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-1.5 text-sm font-semibold hover:bg-surface-2"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
            </svg>
            Save QR
          </a>
        </div>
      )}
      <dl className="mt-4 divide-y divide-line border-y border-line">
        {account.lines.map((l) => (
          <div key={l.label} className="flex items-center justify-between gap-3 py-2.5">
            <div className="min-w-0">
              <dt className="text-xs text-muted">{l.label}</dt>
              <dd className={`break-all font-semibold ${l.big ? "font-mono text-2xl tracking-[0.15em]" : ""}`}>{l.value}</dd>
            </div>
            {l.copy && <CopyText value={l.value} label={`${account.label} ${l.label}`} />}
          </div>
        ))}
      </dl>
      {account.dial && (
        <p className="mt-3 text-xs text-muted">
          No app? Dial <strong className="text-ink">{account.dial}</strong> from your JazzCash number and enter the Till ID.
        </p>
      )}
    </div>
  );
}

/**
 * Optional transaction ID + screenshot drop zone with a preview.
 * @param {{ errors: Record<string,string>, values?: Record<string,string>, onFile?: (has: boolean) => void }} props
 */
export function ProofInputs({ errors, values = {}, onFile }) {
  const [file, setFile] = useState(null);
  const tidId = useId();
  const fileId = useId();

  function pick(e) {
    const f = e.target.files?.[0] ?? null;
    setFile((old) => {
      if (old?.url) URL.revokeObjectURL(old.url);
      return f ? { name: f.name, url: f.type.startsWith("image/") ? URL.createObjectURL(f) : null } : null;
    });
    onFile?.(Boolean(f));
  }

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor={tidId} className="mb-1.5 block text-sm font-semibold">
          Transaction ID <span className="font-normal text-muted">(optional)</span>
        </label>
        <input
          id={tidId}
          name="transactionId"
          autoComplete="off"
          placeholder="e.g. the TID / reference number on your receipt"
          defaultValue={values.transactionId}
          aria-invalid={errors.transactionId ? true : undefined}
          className={inputClass}
        />
        {errors.transactionId && <p className={errorText}>{errors.transactionId}</p>}
      </div>

      <div>
        <label
          htmlFor={fileId}
          className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed px-4 py-6 text-center transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-plum-500 ${
            file ? "border-plum-500 bg-plum-50/60 dark:bg-plum-900/40" : "border-line bg-surface-2/50 hover:border-ink/30"
          }`}
        >
          {file?.url ? (
            // eslint-disable-next-line @next/next/no-img-element -- local blob preview, not optimisable
            <img src={file.url} alt="Your payment screenshot" className="mb-2 max-h-48 rounded-xl border border-line" />
          ) : (
            <svg viewBox="0 0 24 24" className="h-6 w-6 text-muted" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m21 11-8.6 8.6a5 5 0 0 1-7-7L14 4a3.3 3.3 0 0 1 4.7 4.7l-8.6 8.6a1.7 1.7 0 0 1-2.4-2.4L15.6 7" />
            </svg>
          )}
          <span className="font-semibold">{file ? "Change screenshot" : "Attach payment screenshot"}</span>
          <span className="text-xs text-muted">{file ? file.name : "PNG, JPG or WebP, up to 5 MB"}</span>
          <input
            id={fileId}
            name="screenshot"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            required
            onChange={pick}
            aria-invalid={errors.screenshot ? true : undefined}
            className="sr-only"
          />
        </label>
        {errors.screenshot && <p className={errorText}>{errors.screenshot}</p>}
        <p className="mt-1.5 text-xs text-muted">Only you and our team can see it.</p>
      </div>
    </div>
  );
}
