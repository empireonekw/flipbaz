"use client";

import { useEffect } from "react";
import Link from "next/link";
import { unstable_isUnrecognizedActionError as isStaleAction } from "next/navigation";

const RELOAD_KEY = "flipbaz:stale-action-reload";

/**
 * Route-level error boundary: a calm message with a retry, instead of a
 * blank screen. Details stay in the server logs.
 *
 * After a deploy, a tab that was opened before it still holds the old build's
 * Server Action ids ("Server Action … was not found on the server"). A fresh
 * page load fixes that, so we reload once by ourselves (at most every 30 s, so
 * a real server problem can't cause a reload loop).
 */
export default function Error({ error, reset }) {
  useEffect(() => {
    if (isStaleAction(error)) {
      const last = Number(sessionStorage.getItem(RELOAD_KEY) || 0);
      if (Date.now() - last > 30_000) {
        sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
        window.location.reload();
        return;
      }
    }
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center px-6 py-24 text-center">
      <p className="text-sm font-semibold uppercase tracking-wider text-accent-600 dark:text-accent-300">Something went wrong</p>
      <h1 className="mt-2 text-2xl font-display font-normal tracking-tight">We couldn&apos;t load this page</h1>
      <p className="mt-3 text-muted">This is usually temporary. Please try again in a moment.</p>
      <div className="mt-8 flex gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="h-11 rounded-xl bg-ink px-5 text-sm font-semibold text-page hover:bg-ink/85"
        >
          Try again
        </button>
        <Link href="/" className="inline-flex h-11 items-center rounded-xl border border-line px-5 text-sm font-semibold hover:bg-surface-2">
          Go home
        </Link>
      </div>
      {error?.digest && <p className="mt-6 text-xs text-muted">Reference: {error.digest}</p>}
    </div>
  );
}
