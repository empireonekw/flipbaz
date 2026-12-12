"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { inputClass } from "@/components/ui/Field";

/**
 * Date range for Admin → Earnings: quick buttons (Today, Last 7 days, This
 * month…), a From / To calendar, and Day / Week / Month grouping. Everything
 * lives in the URL (?from=&to=&group=) so a view can be bookmarked or shared.
 * @param {{ from: string, to: string, group: string, today: string, presets: { id: string, label: string, from: string, to: string }[] }} props
 */
export default function RangePicker({ from, to, group, today, presets }) {
  const router = useRouter();
  const [f, setF] = useState(from);
  const [t, setT] = useState(to);

  const href = (q) => `/admin/earnings?${new URLSearchParams(q).toString()}`;
  const activePreset = presets.find((p) => p.from === from && p.to === to)?.id;

  function apply(e) {
    e.preventDefault();
    if (!f || !t) return;
    const [a, b] = f <= t ? [f, t] : [t, f];
    router.push(href({ from: a, to: b }));
  }

  const chip = (on) =>
    `inline-flex h-9 items-center rounded-full border px-3.5 text-sm font-semibold transition-colors ${
      on ? "border-plum-900 bg-plum-900 text-white dark:border-plum-300 dark:bg-plum-300 dark:text-plum-950" : "border-line bg-surface hover:bg-surface-2"
    }`;

  return (
    <div className="space-y-4">
      <nav aria-label="Quick ranges" className="flex flex-wrap gap-2">
        {presets.map((p) => (
          <Link key={p.id} href={href({ from: p.from, to: p.to })} className={chip(activePreset === p.id)} aria-current={activePreset === p.id ? "true" : undefined}>
            {p.label}
          </Link>
        ))}
      </nav>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <form onSubmit={apply} className="flex flex-wrap items-end gap-2">
          <label className="text-sm font-medium">
            <span className="mb-1 block">From</span>
            <input type="date" value={f} max={today} onChange={(e) => setF(e.target.value)} className={`${inputClass} w-[11.5rem]`} required />
          </label>
          <label className="text-sm font-medium">
            <span className="mb-1 block">To</span>
            <input type="date" value={t} max={today} onChange={(e) => setT(e.target.value)} className={`${inputClass} w-[11.5rem]`} required />
          </label>
          <button type="submit" className="inline-flex h-11 items-center rounded-xl bg-plum-900 px-5 text-sm font-semibold text-white hover:bg-plum-800 dark:bg-plum-300 dark:text-plum-950">
            Show
          </button>
        </form>

        <nav aria-label="Group by" className="inline-flex w-fit rounded-full border border-line bg-surface p-1">
          {[
            ["day", "Daily"],
            ["week", "Weekly"],
            ["month", "Monthly"],
          ].map(([g, label]) => (
            <Link
              key={g}
              href={href({ from, to, group: g })}
              aria-current={group === g ? "true" : undefined}
              className={`rounded-full px-4 py-1.5 text-sm font-semibold ${group === g ? "bg-plum-900 text-white dark:bg-plum-300 dark:text-plum-950" : "text-muted hover:text-ink"}`}
            >
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
