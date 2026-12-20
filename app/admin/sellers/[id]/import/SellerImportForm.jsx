"use client";

import { useRouter } from "next/navigation";
import { startTransition, useActionState, useRef, useState } from "react";
import Field from "@/components/ui/Field";
import Alert from "@/components/ui/Alert";
import { buttonClass } from "@/components/ui/Button";
import { useHydrated } from "@/components/ui/useHydrated";
import { SHEET_CURRENCIES } from "@/lib/currency";
import { formatPKR } from "@/lib/format";
import { fetchSellerPhotosAction, importSellerSheetAction, retrySellerPhotosAction } from "./actions";

/**
 * Import a supplier sheet for one seller, then download the photos.
 * @param {{ sellerId: string, categories: { _id: string, name: string }[], waiting: number, failed: number, reasons: { reason: string, n: number }[], rate: number, dollarRates: { GBP: number|null, EUR: number|null, live: boolean } }} props
 */
export default function SellerImportForm({ sellerId, categories, waiting, failed = 0, reasons = [], rate, dollarRates }) {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(importSellerSheetAction, {});
  const hydrated = useHydrated();
  const v = state.values ?? {};
  const r = state.result;
  const [categoryId, setCategoryId] = useState(v.categoryId ?? "");
  const [currency, setCurrency] = useState(v.currency ?? "AUTO");
  const ex = r?.example;
  const [photo, setPhoto] = useState(null); // { done, total, saved, failed, running }
  const stop = useRef(false);

  function submit(e) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => formAction(fd));
  }

  async function fetchPhotos(total) {
    stop.current = false;
    let done = 0;
    let saved = 0;
    let failed = 0;
    setPhoto({ done, total, saved, failed, running: true });
    try {
      while (!stop.current) {
        const res = await fetchSellerPhotosAction(sellerId);
        if (res.error) {
          setPhoto((p) => ({ ...p, running: false, error: res.error }));
          return router.refresh();
        }
        done += res.processed;
        saved += res.saved;
        failed += res.failed;
        setPhoto({ done, total: Math.max(total, done + res.remaining), saved, failed, running: true });
        if (!res.remaining || !res.processed) break;
      }
    } catch {
      setPhoto((p) => ({ ...p, error: "Connection dropped. Press the button again to continue." }));
    }
    setPhoto((p) => ({ ...p, running: false }));
    router.refresh();
  }

  const queued = photo?.running ? photo.total - photo.done : waiting;
  const [retrying, setRetrying] = useState(false);

  /** Re-queue failed/missing photos, then start downloading right away. */
  async function retry() {
    setRetrying(true);
    const res = await retrySellerPhotosAction(sellerId);
    setRetrying(false);
    if (res.error) return setPhoto({ done: 0, total: 0, saved: 0, failed: 0, running: false, error: res.error });
    if (res.queued) await fetchPhotos(res.queued + waiting);
    else router.refresh();
  }
  const pct = photo?.total ? Math.round((photo.done / photo.total) * 100) : 0;

  return (
    <div className="space-y-6">
      {state.error && <Alert tone="error">{state.error}</Alert>}
      {r && (
        <Alert tone="success">
          <p className="font-semibold">
            Imported: {r.added} new, {r.updated} updated{r.skipped ? `, ${r.skipped} skipped` : ""}.
          </p>
          <p className="mt-1">
            Price check: {SHEET_CURRENCIES[ex.currency].symbol}
            {ex.price} in the sheet
            {ex.toDollars ? ` = $${ex.dollars} (at ${ex.toDollars})` : ""}
            {ex.usdRate ? ` = ${formatPKR(ex.rupees)} (at Rs ${ex.usdRate} per $1)` : ""}. Buyers pay {formatPKR(ex.final)} with your added %.
          </p>
          {r.photosQueued > 0 && <p className="mt-1">New products stay hidden until their photos download. Press “Fetch photos” below.</p>}
          {r.problems.length > 0 && (
            <ul className="mt-2 list-disc space-y-0.5 pl-5 text-xs">
              {r.problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          )}
        </Alert>
      )}

      {failed > 0 && !photo?.running && (
        <section className="rounded-2xl border border-red-200 bg-red-50/60 p-4 text-sm dark:border-red-900/60 dark:bg-red-950/30" aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-semibold">
                {failed} product{failed === 1 ? " is" : "s are"} missing photos.
              </p>
              {reasons.map((r) => (
                <p key={r.reason} className="text-muted">
                  {r.n} × {r.reason}
                </p>
              ))}
              <p className="text-muted">If the photo links were changed or not understood before, import the sheet again instead of retrying.</p>
            </div>
            <button type="button" onClick={retry} disabled={retrying} className="h-10 rounded-xl bg-plum-900 px-4 text-sm font-semibold text-white hover:bg-plum-800 disabled:opacity-50 dark:bg-plum-300 dark:text-plum-950">
              {retrying ? "Queuing…" : "Retry failed photos"}
            </button>
          </div>
        </section>
      )}

      {(queued > 0 || photo) && (
        <section className="rounded-2xl border border-plum-200 bg-plum-50/60 p-4 dark:border-plum-800 dark:bg-plum-950/40" aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <p>
              {photo?.running
                ? `Downloading photos… ${photo.done} of ${photo.total} products (${photo.saved} photos saved${photo.failed ? `, ${photo.failed} failed` : ""})`
                : photo
                  ? `Done: ${photo.saved} photos saved${photo.failed ? `, ${photo.failed} failed` : ""}.${photo.error ? ` ${photo.error}` : ""}`
                  : `${queued} product${queued === 1 ? " has" : "s have"} photos waiting to download.`}
            </p>
            {photo?.running ? (
              <button type="button" onClick={() => (stop.current = true)} className="h-10 rounded-xl border border-line bg-surface px-4 text-sm font-semibold hover:bg-surface-2">
                Stop
              </button>
            ) : (
              queued > 0 && (
                <button type="button" onClick={() => fetchPhotos(queued)} className="h-10 rounded-xl bg-plum-900 px-4 text-sm font-semibold text-white hover:bg-plum-800 dark:bg-plum-300 dark:text-plum-950">
                  Fetch photos
                </button>
              )
            )}
          </div>
          {photo && (
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-plum-100 dark:bg-plum-900" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Photo download progress">
              <div className="h-full rounded-full bg-plum-700 transition-[width] dark:bg-plum-300" style={{ width: `${pct}%` }} />
            </div>
          )}
        </section>
      )}

      <form onSubmit={submit} method="post" className="space-y-5" noValidate>
        <input type="hidden" name="sellerId" value={sellerId} />
        <Field label="Excel or CSV file" name="file" type="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hint="The first sheet is read. Max 5 MB." />
        <div className="flex items-center gap-3 text-xs font-semibold uppercase tracking-wide text-muted">
          <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
        </div>
        <Field label="Google Sheets link" name="sheet" type="url" placeholder="https://docs.google.com/spreadsheets/d/…" defaultValue={v.sheet ?? ""} hint='Shared as "Anyone with the link". Used only when no file is chosen.' />

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field as="select" label="Prices in the sheet are in" name="currency" value={currency} onChange={(e) => setCurrency(e.target.value)} hint={`Dollars become rupees at Rs ${rate} per $1 (set in Instagram Dropshipping).`}>
            <option value="AUTO">Read it from the sheet (£, €, $ or Rs)</option>
            {Object.entries(SHEET_CURRENCIES).map(([code, c]) => (
              <option key={code} value={code}>
                {c.label}
              </option>
            ))}
          </Field>
          {["GBP", "EUR"].map(
            (code) =>
              (currency === "AUTO" || currency === code) && (
                <Field
                  key={code}
                  label={`US dollars for ${SHEET_CURRENCIES[code].symbol}1`}
                  name={`rate${code}`}
                  inputMode="decimal"
                  defaultValue={v[`rate${code}`] || dollarRates[code] || ""}
                  hint={dollarRates.live ? "Today's bank rate, filled in for you. Change it if you use another." : "Couldn't get today's rate. Check this number."}
                />
              )
          )}
          <Field label="Add to the price, %" name="markup" inputMode="decimal" defaultValue={v.markup ?? "15"} hint="What buyers pay = sheet price + this %." />
          <Field label="Suggested selling price, % above" name="retail" inputMode="decimal" defaultValue={v.retail ?? "30"} hint="Shown to buyers as the price to sell at." />
          <Field label="Days to dispatch" name="days" inputMode="numeric" defaultValue={v.days ?? "5"} />
          <Field as="select" label="Category" name="categoryId" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="">New category…</option>
            {categories.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </Field>
          {!categoryId && <Field label="New category name" name="newCategory" defaultValue={v.newCategory ?? "Rugs"} />}
        </div>

        <div className="border-t border-line pt-5">
          <button type="submit" disabled={!hydrated || isPending} className={buttonClass({ size: "lg" })}>
            {isPending ? "Importing…" : "Import products"}
          </button>
        </div>
      </form>
    </div>
  );
}
