"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { unstable_isUnrecognizedActionError as isStaleAction } from "next/navigation";
import { isConnectionError, isOldPageError } from "@/lib/error-kind";

const RELOAD_KEY = "flipbaz:auto-reload";
const RELOAD_EVERY_MS = 30_000;

/** Reload once by ourselves; at most every 30 s, so a real problem can't cause a loop. */
function reloadOnce() {
  try {
    if (Date.now() - Number(sessionStorage.getItem(RELOAD_KEY) || 0) < RELOAD_EVERY_MS) return false;
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch {
    return false; // storage is off: without it we couldn't stop a loop
  }
  window.location.reload();
  return true;
}

/**
 * Route-level error boundary: a calm message with a retry, instead of a
 * blank screen. Details stay in the server logs.
 *
 *  - Page from before a deploy (old Server Action ids or code files): a fresh
 *    load fixes it, so we reload once by ourselves.
 *  - Connection dropped while opening a page: same, reload once.
 *  - Connection dropped while SENDING something: the server may have received
 *    it, so we never resend. We say so, and point buyers to their orders.
 */
export default function Error({ error, reset }) {
  const offline = isConnectionError(error);
  // Set by lib/top-line.js when a form's request was the one that broke.
  const [sending] = useState(() => offline && Date.now() - (window.__flipbazSendFailed ?? 0) < 5000);
  const buyer = offline && window.location.pathname.startsWith("/dashboard");

  useEffect(() => {
    const fixable = isStaleAction(error) || isOldPageError(error) || (offline && !sending);
    if (fixable && reloadOnce()) return;
    console.error(error);
  }, [error, offline, sending]);

  return (
    <div className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center px-6 py-24 text-center">
      <p className="text-sm font-semibold uppercase tracking-wider text-accent-600 dark:text-accent-300">{offline ? "No connection" : "Something went wrong"}</p>
      <h1 className="mt-2 text-2xl font-display font-normal tracking-tight">{offline ? "Your internet connection dropped" : "We couldn't load this page"}</h1>
      <p className="mt-3 text-muted">
        {!offline
          ? "This is usually temporary. Please try again in a moment."
          : !sending
            ? "Check your internet, then try again."
            : buyer
              ? "Check your internet, then try again. If you were sending an order or a payment, look in your orders first: it may have arrived already."
              : "What you sent may not have arrived. Check your internet, then try again."}
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={() => (offline ? window.location.reload() : reset())}
          className="h-11 rounded-xl bg-ink px-5 text-sm font-semibold text-page hover:bg-ink/85"
        >
          Try again
        </button>
        <Link
          href={sending && buyer ? "/dashboard/orders" : "/"}
          className="inline-flex h-11 items-center rounded-xl border border-line px-5 text-sm font-semibold hover:bg-surface-2"
        >
          {sending && buyer ? "My orders" : "Go home"}
        </Link>
      </div>
      {error?.digest && <p className="mt-6 text-xs text-muted">Reference: {error.digest}</p>}
    </div>
  );
}
