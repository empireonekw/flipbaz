"use client";

import { useState } from "react";

/**
 * Long text shown a few lines at a time with a "Learn more" toggle.
 * @param {{ text: string }} props
 */
export function ExpandableText({ text }) {
  const [open, setOpen] = useState(false);
  const long = text.length > 220;
  return (
    <div>
      <div className="relative">
        <p className={`whitespace-pre-line text-pretty text-[15px] leading-relaxed text-muted ${!open && long ? "line-clamp-4" : ""}`}>{text}</p>
        {!open && long && <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-page to-transparent" />}
      </div>
      {long && (
        <div className="mt-3 text-center">
          <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="rounded-full border-2 border-line px-6 py-2.5 text-[15px] font-medium hover:bg-surface-2">
            {open ? "Show less" : "Learn more about this item"}
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Small copy-to-clipboard icon button.
 * @param {{ value: string, label: string }} props
 */
export function CopyText({ value, label }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {
          // Clipboard blocked: nothing else to do.
        }
      }}
      aria-label={done ? "Copied" : label}
      title={done ? "Copied" : label}
      className="rounded-md p-1 text-muted hover:bg-surface-2 hover:text-ink"
    >
      {done ? (
        <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="m4.5 10.5 3.5 3.5 7.5-8" />
        </svg>
      ) : (
        <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <rect x="7" y="7" width="9" height="9" rx="1.5" />
          <path d="M13 7V4.5A1.5 1.5 0 0 0 11.5 3h-7A1.5 1.5 0 0 0 3 4.5v7A1.5 1.5 0 0 0 4.5 13H7" />
        </svg>
      )}
    </button>
  );
}
