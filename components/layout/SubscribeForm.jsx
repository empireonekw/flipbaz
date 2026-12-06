"use client";

import { useActionState } from "react";
import { subscribeToUpdates } from "@/app/(public)/contact/actions";

/**
 * Footer "Get in touch" pill: email field with a Subscribe button inside it.
 * Saves to the admin inbox via subscribeToUpdates.
 */
export default function SubscribeForm() {
  const [state, action, pending] = useActionState(subscribeToUpdates, {});
  if (state.ok) {
    return <p className="rounded-full border border-white/20 px-5 py-3.5 text-sm text-white/85">Thanks! We&apos;ll keep you posted.</p>;
  }
  return (
    <form action={action} className="space-y-2" noValidate>
      <div className="flex items-center gap-2 rounded-full border border-white/25 p-1.5 pl-5 transition-colors focus-within:border-brand-300">
        <label htmlFor="footer-email" className="sr-only">
          Your email
        </label>
        <input
          id="footer-email"
          name="email"
          suppressHydrationWarning
          type="email"
          required
          autoComplete="email"
          placeholder="Enter your email"
          aria-invalid={state.error ? true : undefined}
          aria-describedby={state.error ? "footer-email-error" : undefined}
          className="min-w-0 flex-1 bg-transparent py-2 text-sm text-white placeholder:text-white/45 focus:outline-none"
        />
        {/* Honeypot: hidden from people, filled by bots. */}
        <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
        <button
          type="submit"
          suppressHydrationWarning
          disabled={pending}
          className="shrink-0 rounded-full bg-brand-400 px-5 py-2.5 text-sm font-semibold text-[#14213d] transition-colors hover:bg-brand-300 disabled:opacity-60"
        >
          {pending ? "Sending…" : "Subscribe"}
        </button>
      </div>
      {state.error && (
        <p id="footer-email-error" className="pl-5 text-sm text-red-300">
          {state.error}
        </p>
      )}
    </form>
  );
}
