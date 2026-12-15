"use client";

import { useEffect, useSyncExternalStore } from "react";
import { formatPKR } from "@/lib/format";

/*
 * Buyer's Rs / $ display choice. Prices are stored and charged in rupees;
 * dollars are only shown, at the admin's dollar rate (Admin → Instagram
 * Dropshipping). The choice and the last rate live in localStorage so every
 * page (and tab) agrees. Server render is always rupees.
 */
const KEY = "fb-currency";
const RATE_KEY = "fb-usd-rate";
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());

function read() {
  try {
    return `${localStorage.getItem(KEY) === "USD" ? "USD" : "PKR"}|${Number(localStorage.getItem(RATE_KEY)) || 0}`;
  } catch {
    return "PKR|0";
  }
}
function subscribe(cb) {
  listeners.add(cb);
  const onStorage = (e) => (e.key === KEY || e.key === RATE_KEY) && cb();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}
const useCurrency = () => {
  const [cur, rate] = useSyncExternalStore(subscribe, read, () => "PKR|0").split("|");
  return { cur, rate: Number(rate) };
};

function setChoice(cur) {
  try {
    localStorage.setItem(KEY, cur);
  } catch {
    /* private mode: just this page */
  }
  emit();
}

/** "$12.40" for small amounts, "$1,240" for bigger ones. */
export function formatUSD(pkr, rate) {
  const usd = pkr / rate;
  return `$${usd.toLocaleString("en-US", { minimumFractionDigits: usd < 100 ? 2 : 0, maximumFractionDigits: usd < 100 ? 2 : 0 })}`;
}

/**
 * A rupee amount, shown in the buyer's chosen currency.
 * @param {{ pkr: number }} props
 */
export function Money({ pkr }) {
  const { cur, rate } = useCurrency();
  if (cur === "USD" && rate > 0) return <span title={formatPKR(pkr)}>{formatUSD(pkr, rate)}</span>;
  return <>{formatPKR(pkr)}</>;
}

/**
 * Rs | $ toggle. Also records the current dollar rate for <Money>.
 * @param {{ rate: number, className?: string }} props
 */
export function CurrencySwitch({ rate, className = "" }) {
  const { cur } = useCurrency();
  useEffect(() => {
    try {
      if (rate > 0 && Number(localStorage.getItem(RATE_KEY)) !== rate) {
        localStorage.setItem(RATE_KEY, String(rate));
        emit();
      }
    } catch {
      /* ignore */
    }
  }, [rate]);
  if (!(rate > 0)) return null;
  const btn = (c, label) => (
    <button
      type="button"
      onClick={() => setChoice(c)}
      aria-pressed={cur === c}
      className={`rounded-full px-3 py-1 text-xs font-semibold ${cur === c ? "bg-ink text-page" : "text-muted hover:text-ink"}`}
    >
      {label}
    </button>
  );
  return (
    <div className={`inline-flex items-center gap-2 ${className}`}>
      <div role="group" aria-label="Show prices in" className="inline-flex rounded-full border border-line bg-surface p-0.5">
        {btn("PKR", "Rs")}
        {btn("USD", "$")}
      </div>
      {cur === "USD" && <span className="text-[11px] text-muted">$1 = Rs {rate.toLocaleString("en-US")} · you pay in Rs</span>}
    </div>
  );
}
