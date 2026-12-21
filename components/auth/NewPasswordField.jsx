"use client";

import { useId, useState } from "react";
import { inputClass } from "@/components/ui/Field";

/**
 * New-password box with a show/hide button.
 * @param {{ label: string, name: string, hint?: string, error?: string }} props
 */
export default function NewPasswordField({ label, name, hint, error }) {
  const id = useId();
  const [show, setShow] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={show ? "text" : "password"}
          autoComplete="new-password"
          required
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? `${id}-help` : undefined}
          className={`${inputClass} pr-12`}
          suppressHydrationWarning
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? "Hide password" : "Show password"}
          aria-pressed={show}
          className="absolute inset-y-0 right-1.5 my-auto inline-flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-ink"
          suppressHydrationWarning
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z" />
            <circle cx="12" cy="12" r="2.8" />
            {show && <path d="M4 4l16 16" />}
          </svg>
        </button>
      </div>
      {(error || hint) && (
        <p id={`${id}-help`} className={error ? "mt-1.5 text-sm font-medium text-red-600 dark:text-red-400" : "mt-1.5 text-xs text-muted"}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}
