"use client";

import { createContext, startTransition, useActionState, useContext, useId, useState } from "react";
import { deleteProductsAction } from "@/app/admin/products/actions";
import { buttonClass } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/Field";
import { MAX_BULK_DELETE } from "@/lib/validators/admin";

/** Ticked products, id → title. Lives above the list, so ticks survive page changes, searches and tabs. */
const Selection = createContext(null);

const products = (n) => `${n} product${n === 1 ? "" : "s"}`;

/** Wrap the products list: adds the bar that deletes the ticked products. */
export default function ProductSelection({ children }) {
  const [picked, setPicked] = useState(() => new Map());
  const [open, setOpen] = useState(false);
  const [state, formAction, isPending] = useActionState(async (prev, formData) => {
    if (!formData) return {}; // message closed
    const res = await deleteProductsAction(prev, formData);
    if (res.ok) {
      setPicked(new Map());
      setOpen(false);
    }
    return res;
  }, {});
  const passwordId = useId();

  /** Tick or untick some products. */
  const set = (items, on) =>
    setPicked((old) => {
      const next = new Map(old);
      for (const { id, title } of items) if (on) next.set(id, title);
        else next.delete(id);
      return next;
    });

  const n = picked.size;
  const tooMany = n > MAX_BULK_DELETE;
  const names = [...picked.values()];

  return (
    <Selection.Provider value={{ picked, set }}>
      {children}
      {state.ok && !n && (
        <div role="status" className="sticky bottom-3 z-20 mt-6 flex items-start justify-between gap-3 rounded-2xl border border-line bg-surface p-4 text-sm font-medium shadow-xl">
          <p>{state.ok}</p>
          <button type="button" onClick={() => startTransition(() => formAction(null))} className="shrink-0 font-semibold underline underline-offset-2">
            Close
          </button>
        </div>
      )}
      {n > 0 && (
        <section aria-label="Selected products" className="sticky bottom-3 z-20 mt-6 rounded-2xl border border-line bg-surface p-4 shadow-xl">
          {open ? (
            <form
              method="post"
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                for (const id of picked.keys()) fd.append("ids", id);
                startTransition(() => formAction(fd));
              }}
            >
              <div>
                <p className="font-semibold">Delete {products(n)} forever?</p>
                <p className="mt-0.5 line-clamp-2 text-sm text-muted">
                  {names.slice(0, 3).join(", ")}
                  {n > 3 && ` and ${n - 3} more`}
                </p>
                <p className="mt-1 text-sm text-muted">This can&apos;t be undone. Products that were already ordered are hidden instead, so old orders keep working.</p>
              </div>
              <div>
                <label htmlFor={passwordId} className="mb-1 block text-sm font-medium">
                  Your admin password
                </label>
                <input
                  id={passwordId}
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  autoFocus
                  aria-invalid={state.error ? true : undefined}
                  className={`${inputClass} sm:max-w-sm`}
                />
              </div>
              {state.error && (
                <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">
                  {state.error}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <button type="submit" disabled={isPending} className={buttonClass({ variant: "danger", size: "sm" })}>
                  {isPending ? "Deleting…" : `Delete ${products(n)}`}
                </button>
                <button type="button" disabled={isPending} onClick={() => setOpen(false)} className={buttonClass({ variant: "outline", size: "sm" })}>
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-semibold" aria-live="polite">
                {n} selected
                {tooMany && <span className="block text-xs font-medium text-red-600 dark:text-red-400">Delete up to {MAX_BULK_DELETE} at a time.</span>}
              </p>
              <div className="flex gap-2">
                <button type="button" onClick={() => setPicked(new Map())} className={buttonClass({ variant: "outline", size: "sm" })}>
                  Clear
                </button>
                <button
                  type="button"
                  disabled={tooMany}
                  onClick={() => {
                    setOpen(true);
                    if (state.error) startTransition(() => formAction(null));
                  }}
                  className={buttonClass({ variant: "danger", size: "sm" })}
                >
                  Delete
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </Selection.Provider>
  );
}

/** Tick box on a product card's photo. @param {{ id: string, title: string }} props */
export function SelectProduct({ id, title }) {
  const { picked, set } = useContext(Selection);
  return (
    <label className="absolute right-0 top-0 z-10 flex h-12 w-12 cursor-pointer items-center justify-center">
      <input
        type="checkbox"
        checked={picked.has(id)}
        onChange={(e) => set([{ id, title }], e.target.checked)}
        aria-label={`Select ${title}`}
        className="h-6 w-6 cursor-pointer rounded accent-red-600 shadow-md"
      />
    </label>
  );
}

/** "Select all on this page". @param {{ items: { id: string, title: string }[] }} props */
export function SelectPage({ items }) {
  const { picked, set } = useContext(Selection);
  const on = items.filter((i) => picked.has(i.id)).length;
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium">
      <input
        type="checkbox"
        checked={on === items.length}
        ref={(el) => {
          if (el) el.indeterminate = on > 0 && on < items.length;
        }}
        onChange={(e) => set(items, e.target.checked)}
        className="h-5 w-5 rounded accent-red-600"
      />
      Select all on this page
    </label>
  );
}
