"use client";

import { startTransition, useActionState, useEffect, useState } from "react";
import { inputClass } from "@/components/ui/Field";
import { bulkEditDropAction } from "./actions";

/**
 * "Edit" for many products at once. Every section is optional; only filled
 * ones change anything.
 * @param {{ scope: "selected"|"all", ids: () => string[], count: number, q: string, status: string, onClose: () => void, onDone: (message: string) => void }} props
 */
export default function BulkEditPanel({ scope, ids, count, q, status, onClose, onDone }) {
  const [state, formAction, pending] = useActionState(bulkEditDropAction, {});
  const [priceMode, setPriceMode] = useState("");
  const [compareMode, setCompareMode] = useState("");
  const [brandMode, setBrandMode] = useState("");

  useEffect(() => {
    if (state.ok) onDone(state.ok);
  }, [state, onDone]);

  function submit(e) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.set("scope", scope);
    fd.set("q", q);
    fd.set("status", status);
    if (scope === "selected") ids().forEach((id) => fd.append("ids", id));
    startTransition(() => formAction(fd));
  }

  const label = "mb-1 block text-xs font-semibold uppercase tracking-wide text-muted";
  const box = "rounded-xl border border-line bg-page p-3";
  const valueHint = { set: "New price", percent: "% (use -10 for 10% off)", add: "Amount (use -5 to subtract)" };

  return (
    <form onSubmit={submit} className="mx-4 mb-4 space-y-4 rounded-2xl border border-plum-200 bg-plum-50/50 p-4 sm:mx-5 dark:border-plum-800 dark:bg-plum-950/30">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-semibold">
          Edit {count} product{count === 1 ? "" : "s"}
          {scope === "all" && (q || status) ? " in this view" : ""}
        </h3>
        <button type="button" onClick={onClose} className="h-8 rounded-lg px-2 text-sm text-muted hover:bg-surface-2 hover:text-ink">
          Close
        </button>
      </div>
      <p className="text-sm text-muted">Fill only what you want to change. Everything else stays as it is.</p>

      <div className="grid gap-3 xl:grid-cols-2">
        <fieldset className={box}>
          <legend className={label}>Code: find &amp; replace</legend>
          <div className="flex items-center gap-2">
            <input name="codeFind" placeholder="Find, e.g. MB-" maxLength={40} className={`${inputClass} min-w-0`} aria-label="Code text to find" />
            <span aria-hidden="true">→</span>
            <input name="codeReplace" placeholder="Replace, e.g. FB-" maxLength={40} className={`${inputClass} min-w-0`} aria-label="Replace code text with" />
          </div>
        </fieldset>

        <fieldset className={box}>
          <legend className={label}>Name: find &amp; replace</legend>
          <div className="flex items-center gap-2">
            <input name="titleFind" placeholder="Find" maxLength={100} className={`${inputClass} min-w-0`} aria-label="Name text to find" />
            <span aria-hidden="true">→</span>
            <input name="titleReplace" placeholder="Replace (empty = remove)" maxLength={100} className={`${inputClass} min-w-0`} aria-label="Replace name text with" />
          </div>
        </fieldset>

        <fieldset className={box}>
          <legend className={label}>Brand</legend>
          <div className="flex gap-2">
            <select name="brandMode" value={brandMode} onChange={(e) => setBrandMode(e.target.value)} className={`${inputClass} w-40`} aria-label="Brand change">
              <option value="">Leave as is</option>
              <option value="set">Set to</option>
              <option value="clear">Clear</option>
            </select>
            {brandMode === "set" && <input name="brand" maxLength={60} placeholder="Brand name" className={`${inputClass} min-w-0 flex-1`} aria-label="New brand" />}
          </div>
        </fieldset>

        <fieldset className={box}>
          <legend className={label}>Currency</legend>
          <select name="currency" defaultValue="" className={inputClass} aria-label="Currency">
            <option value="">Leave as is</option>
            <option value="USD">US dollars ($)</option>
            <option value="PKR">Pakistani rupees (Rs)</option>
          </select>
          <p className="mt-1 text-xs text-muted">Only the label changes; prices are not converted.</p>
        </fieldset>

        <fieldset className={box}>
          <legend className={label}>Price</legend>
          <div className="flex gap-2">
            <select name="priceMode" value={priceMode} onChange={(e) => setPriceMode(e.target.value)} className={`${inputClass} w-40`} aria-label="Price change">
              <option value="">Leave as is</option>
              <option value="set">Set to</option>
              <option value="percent">Change by %</option>
              <option value="add">Add / subtract</option>
            </select>
            {priceMode && <input name="priceValue" inputMode="decimal" placeholder={valueHint[priceMode]} className={`${inputClass} min-w-0 flex-1`} aria-label={valueHint[priceMode]} />}
          </div>
        </fieldset>

        <fieldset className={box}>
          <legend className={label}>Compare price</legend>
          <div className="flex gap-2">
            <select name="compareMode" value={compareMode} onChange={(e) => setCompareMode(e.target.value)} className={`${inputClass} w-40`} aria-label="Compare price change">
              <option value="">Leave as is</option>
              <option value="set">Set to</option>
              <option value="percent">Change by %</option>
              <option value="add">Add / subtract</option>
              <option value="clear">Remove</option>
            </select>
            {compareMode && compareMode !== "clear" && (
              <input name="compareValue" inputMode="decimal" placeholder={valueHint[compareMode]} className={`${inputClass} min-w-0 flex-1`} aria-label={valueHint[compareMode]} />
            )}
          </div>
        </fieldset>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="h-10 rounded-xl bg-plum-900 px-5 text-sm font-semibold text-white hover:bg-plum-800 disabled:opacity-50 dark:bg-plum-300 dark:text-plum-950">
          {pending ? "Saving…" : `Apply to ${count} product${count === 1 ? "" : "s"}`}
        </button>
        {state.error && (
          <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">
            {state.error}
          </p>
        )}
      </div>
    </form>
  );
}
