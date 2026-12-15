"use client";

import { startTransition, useActionState, useCallback, useEffect, useState } from "react";
import { bulkDropActionForm } from "./actions";
import BulkEditPanel from "./BulkEditPanel";

export const BULK_FORM = "drop-bulk";
const boxes = () => [...document.querySelectorAll(`input[type=checkbox][form="${BULK_FORM}"][name="ids"]`)];

/**
 * Bulk actions for the products list. Row checkboxes live in the rows (with
 * form="drop-bulk", so no nested forms); this bar holds "Select all", the
 * count, and Make live / Hide / Delete for the ticked ones, plus buttons for
 * every product in the current tab + search (all pages).
 * @param {{ total: number, q: string, status: string }} props
 */
export default function BulkBar({ total, q, status }) {
  const [state, formAction, pending] = useActionState(bulkDropActionForm, {});
  const [count, setCount] = useState(0);
  const [onPage, setOnPage] = useState(0);
  const [confirming, setConfirming] = useState(null); // "delete" | "all-live" | "all-hide"
  const [editing, setEditing] = useState(null); // null | "selected" | "all"
  const [editMsg, setEditMsg] = useState("");
  const editDone = useCallback((message) => {
    boxes().forEach((b) => (b.checked = false));
    document.dispatchEvent(new Event("change"));
    setEditing(null);
    setEditMsg(message);
  }, []);

  useEffect(() => {
    const sync = () => {
      const b = boxes();
      setOnPage(b.length);
      setCount(b.filter((x) => x.checked).length);
    };
    sync();
    document.addEventListener("change", sync);
    return () => document.removeEventListener("change", sync);
  }, []);

  // Clear ticks after a successful action.
  useEffect(() => {
    if (!state.ok) return;
    boxes().forEach((b) => (b.checked = false));
    document.dispatchEvent(new Event("change")); // the listener above re-counts
  }, [state]);

  function selectAll(on) {
    boxes().forEach((b) => (b.checked = on));
    setCount(on ? boxes().length : 0);
  }

  function run(op, scope = "selected") {
    const fd = new FormData();
    fd.set("op", op);
    fd.set("scope", scope);
    fd.set("q", q);
    fd.set("status", status);
    if (scope === "selected") boxes().filter((b) => b.checked).forEach((b) => fd.append("ids", b.value));
    setConfirming(null);
    startTransition(() => formAction(fd));
  }

  const btn = "h-9 rounded-xl px-3 text-sm font-semibold disabled:opacity-40";
  const outline = `${btn} border border-line bg-surface hover:bg-surface-2`;
  const primary = `${btn} bg-plum-900 text-white hover:bg-plum-800 dark:bg-plum-300 dark:text-plum-950`;
  const filtered = Boolean(status || q);
  const scopeText = filtered ? `all ${total} in this view` : `all ${total}`;
  const phrase = `all ${total} product${total === 1 ? "" : "s"}${filtered ? " in this view" : ""}`;

  return (
    <div className="space-y-2">
      <form id={BULK_FORM} onSubmit={(e) => e.preventDefault()} />
      <div className="flex flex-wrap items-center gap-2 px-4 py-3 sm:px-5">
        <label className="mr-2 inline-flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={onPage > 0 && count === onPage}
            ref={(el) => el && (el.indeterminate = count > 0 && count < onPage)}
            onChange={(e) => selectAll(e.target.checked)}
            className="h-5 w-5 rounded accent-plum-700"
            aria-label="Select all products on this page"
          />
          {count ? `${count} selected` : "Select all"}
        </label>

        {count > 0 ? (
          confirming === "delete" ? (
            <>
              <span className="text-sm font-medium text-red-600 dark:text-red-400">Delete {count} product{count === 1 ? "" : "s"}?</span>
              <button type="button" onClick={() => run("delete")} disabled={pending} className={`${btn} bg-red-600 text-white hover:bg-red-700`}>
                Yes, delete
              </button>
              <button type="button" onClick={() => setConfirming(null)} className={outline}>
                Cancel
              </button>
            </>
          ) : (
            <>
              <button type="button" onClick={() => run("live")} disabled={pending} className={primary}>
                Make live
              </button>
              <button type="button" onClick={() => run("hide")} disabled={pending} className={outline}>
                Hide
              </button>
              <button type="button" onClick={() => setEditing("selected")} disabled={pending} className={outline}>
                Edit
              </button>
              <button type="button" onClick={() => setConfirming("delete")} disabled={pending} className={`${btn} text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40`}>
                Delete
              </button>
            </>
          )
        ) : (
          total > 0 &&
          (confirming === "all-live" || confirming === "all-hide" ? (
            <>
              <span className="text-sm font-medium">
                {confirming === "all-live" ? `Make ${phrase} live?` : `Hide ${phrase}?`}
              </span>
              <button type="button" onClick={() => run(confirming === "all-live" ? "live" : "hide", "all")} disabled={pending} className={primary}>
                Yes
              </button>
              <button type="button" onClick={() => setConfirming(null)} className={outline}>
                Cancel
              </button>
            </>
          ) : (
            <>
              <button type="button" onClick={() => setConfirming("all-live")} disabled={pending} className={primary}>
                Make {scopeText} live
              </button>
              <button type="button" onClick={() => setConfirming("all-hide")} disabled={pending} className={outline}>
                Hide {scopeText}
              </button>
              <button type="button" onClick={() => setEditing("all")} disabled={pending} className={outline}>
                Edit {scopeText}
              </button>
            </>
          ))
        )}

        {pending && <span className="text-sm text-muted">Working…</span>}
        {editMsg && !pending && !state.ok && !state.error && (
          <span role="status" className="text-sm font-medium text-plum-700 dark:text-plum-300">
            {editMsg}
          </span>
        )}
        {!pending && (state.ok || state.error) && (
          <span role={state.error ? "alert" : "status"} className={`text-sm font-medium ${state.error ? "text-red-600 dark:text-red-400" : "text-plum-700 dark:text-plum-300"}`}>
            {state.ok ?? state.error}
          </span>
        )}
      </div>
      {editing && (
        <BulkEditPanel
          key={editing}
          scope={editing === "all" ? "all" : "selected"}
          count={editing === "all" ? total : count}
          ids={() => boxes().filter((b) => b.checked).map((b) => b.value)}
          q={q}
          status={status}
          onClose={() => setEditing(null)}
          onDone={editDone}
        />
      )}
    </div>
  );
}
