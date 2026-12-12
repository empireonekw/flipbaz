"use client";

import { useState } from "react";
import { formatPKR } from "@/lib/format";

/**
 * Bars of money received per period (day / week / month), with what Flip Baz
 * keeps drawn darker inside each bar. Hover, tap or use arrow keys to read a
 * period; the busiest one is labelled.
 * @param {{ data: { key: string, label: string, received: number, kept: number, count: number }[] }} props
 */
export default function EarningsChart({ data }) {
  const [active, setActive] = useState(null);
  const max = Math.max(0, ...data.map((d) => d.received));
  const peak = max > 0 ? data.findIndex((d) => d.received === max) : -1;
  const a = active == null ? null : data[active];
  const n = data.length;

  function onKey(e) {
    if (e.key === "ArrowRight") setActive((i) => Math.min(n - 1, (i ?? -1) + 1));
    else if (e.key === "ArrowLeft") setActive((i) => Math.max(0, (i ?? n) - 1));
    else return;
    e.preventDefault();
  }

  return (
    <div>
      <div className="mb-3 flex min-h-12 flex-wrap items-end justify-between gap-2 text-sm">
        {a ? (
          <div>
            <p className="font-semibold">{a.label}</p>
            <p className="text-muted">
              Received <strong className="text-ink">{formatPKR(a.received)}</strong> · Flip Baz keeps{" "}
              <strong className="text-ink">{formatPKR(a.kept)}</strong> · {a.count} payment{a.count === 1 ? "" : "s"}
            </p>
          </div>
        ) : (
          <p className="text-muted">Hover or tap a bar to see that {n > 0 ? "period" : "day"}.</p>
        )}
        <div className="flex items-center gap-4 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-plum-200 dark:bg-plum-700" aria-hidden="true" />
            Received
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-plum-700 dark:bg-plum-300" aria-hidden="true" />
            Flip Baz keeps
          </span>
        </div>
      </div>

      <div
        role="img"
        aria-label={`Money received per period. Highest: ${peak >= 0 ? `${data[peak].label}, ${formatPKR(max)}` : "none"}.`}
        tabIndex={0}
        onKeyDown={onKey}
        onMouseLeave={() => setActive(null)}
        className="relative flex h-48 items-end gap-[2px] border-b border-line outline-none focus-visible:ring-2 focus-visible:ring-plum-500 sm:gap-1"
      >
        {max === 0 && <p className="absolute inset-x-0 top-1/3 text-center text-sm text-muted">No approved payments in this range.</p>}
        {data.map((d, i) => {
          const h = max ? (d.received / max) * 100 : 0;
          const k = max ? (Math.max(0, d.kept) / max) * 100 : 0;
          return (
            <button
              key={d.key}
              type="button"
              tabIndex={-1}
              aria-label={`${d.label}: ${formatPKR(d.received)}`}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onClick={() => setActive(i)}
              className="group relative flex h-full min-w-0 flex-1 items-end"
            >
              <span
                className={`relative block w-full rounded-t-[3px] transition-colors ${active === i ? "bg-plum-300 dark:bg-plum-600" : "bg-plum-200 dark:bg-plum-700"}`}
                style={{ height: `${h}%`, minHeight: d.received ? 2 : 0 }}
              >
                <span className="absolute inset-x-0 bottom-0 block rounded-t-[3px] bg-plum-700 dark:bg-plum-300" style={{ height: h ? `${(k / h) * 100}%` : 0 }} />
              </span>
              {i === peak && active == null && n <= 40 && (
                <span className="pointer-events-none absolute left-1/2 -translate-x-1/2 -translate-y-full whitespace-nowrap pb-1 text-[11px] font-semibold tabular-nums" style={{ bottom: `${h}%` }}>
                  {formatPKR(d.received)}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {n > 0 && (
        <div className="mt-1.5 flex justify-between text-[11px] text-muted">
          <span>{data[0].label}</span>
          {n > 1 && <span>{data[n - 1].label}</span>}
        </div>
      )}
    </div>
  );
}
