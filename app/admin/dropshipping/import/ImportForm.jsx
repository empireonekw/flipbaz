"use client";

import Link from "next/link";
import { startTransition, useActionState } from "react";
import Field from "@/components/ui/Field";
import Alert from "@/components/ui/Alert";
import { buttonClass } from "@/components/ui/Button";
import { useHydrated } from "@/components/ui/useHydrated";
import { importDropProductsAction } from "../actions";

/** Bulk import from a Google Sheets link or a CSV file. */
export default function ImportForm() {
  const [state, formAction, isPending] = useActionState(importDropProductsAction, {});
  const hydrated = useHydrated();
  const v = state.values ?? {};
  const r = state.result;

  function onSubmit(e) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => formAction(fd));
  }

  return (
    <div className="space-y-6">
      {state.error && <Alert tone="error">{state.error}</Alert>}
      {r && (
        <Alert tone="success">
          <p className="font-semibold">
            Imported: {r.added} new, {r.updated} updated{r.skipped ? `, ${r.skipped} row${r.skipped === 1 ? "" : "s"} skipped` : ""}.
          </p>
          {r.photosQueued > 0 && (
            <p className="mt-1">
              {r.photosQueued} product{r.photosQueued === 1 ? " has" : "s have"} photo links to download.{" "}
              <Link href="/admin/dropshipping" className="font-semibold underline underline-offset-2">
                Go to the list and press “Fetch photos”
              </Link>
              .
            </p>
          )}
          {r.problems.length > 0 && (
            <ul className="mt-2 list-disc space-y-0.5 pl-5 text-xs">
              {r.problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          )}
        </Alert>
      )}

      <form onSubmit={onSubmit} method="post" className="space-y-5" noValidate>
        <Field
          label="Google Sheets link"
          name="sheet"
          type="url"
          placeholder="https://docs.google.com/spreadsheets/d/…"
          defaultValue={v.sheet ?? ""}
          hint='Share the sheet as "Anyone with the link" (Viewer). The tab in the link is imported.'
        />
        <div className="flex items-center gap-3 text-xs font-semibold uppercase tracking-wide text-muted">
          <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
        </div>
        <Field label="CSV file" name="file" type="file" accept=".csv,text/csv" hint="Used instead of the link when chosen. In Google Sheets: File → Download → CSV." />
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field as="select" label="Prices in the sheet are in" name="currency" defaultValue={v.currency ?? "USD"}>
            <option value="USD">US dollars ($)</option>
            <option value="PKR">Pakistani rupees (Rs)</option>
          </Field>
        </div>
        <label className="flex items-center gap-3 text-sm font-medium">
          <input type="checkbox" name="live" defaultChecked={v.live === "on"} className="h-5 w-5 rounded accent-plum-700" />
          Make new products live (leave off to import them hidden)
        </label>
        <div className="border-t border-line pt-5">
          <button type="submit" disabled={!hydrated || isPending} className={buttonClass({ size: "lg" })}>
            {isPending ? "Importing…" : "Import products"}
          </button>
        </div>
      </form>
    </div>
  );
}
