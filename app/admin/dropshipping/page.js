import { Suspense } from "react";
import Link from "next/link";
import { AdminHeader, EmptyState, FilterTabs, adminCard, one, withQuery } from "@/components/admin/AdminUI";
import InlineAction from "@/components/admin/InlineAction";
import Alert from "@/components/ui/Alert";
import { buttonClass } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/Field";
import { requireAdmin } from "@/lib/auth/dal";
import { listDropProducts } from "@/lib/admin/dropship";
import { deleteDropProductAction, toggleDropLiveAction } from "./actions";
import BulkBar, { BULK_FORM } from "./BulkBar";
import PhotoFetcher from "./PhotoFetcher";
import RateForm from "./RateForm";
import { getUsdRate } from "@/lib/settings";
import { dropPrice } from "./price";

export const metadata = { title: "Instagram Dropshipping · Admin" };

const BASE = "/admin/dropshipping";

async function DropList({ searchParams }) {
  await requireAdmin();
  const sp = await searchParams;
  const q = one(sp.q) ?? "";
  const status = one(sp.status) ?? "";
  const [{ items, total, page, pages, counts }, rate] = await Promise.all([listDropProducts({ q, status, page: one(sp.page) }), getUsdRate()]);
  const href = (extra) => withQuery(BASE, { q: q || undefined, status: status || undefined, ...extra });

  return (
    <div className="space-y-5">
      {one(sp.deleted) && <Alert tone="success">Product deleted.</Alert>}
      <RateForm rate={rate} inInventory={counts.inInventory} />
      <PhotoFetcher pending={counts.pending} failed={counts.failed} />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <FilterTabs
          label="Filter products"
          tabs={[
            { href: withQuery(BASE, { q: q || undefined }), label: `All (${counts.all})`, active: !status },
            { href: withQuery(BASE, { q: q || undefined, status: "hidden" }), label: `Hidden (${counts.hidden})`, active: status === "hidden" },
            { href: withQuery(BASE, { q: q || undefined, status: "live" }), label: `Live (${counts.live})`, active: status === "live" },
            { href: withQuery(BASE, { q: q || undefined, status: "nophotos" }), label: `No photos (${counts.noPhotos})`, active: status === "nophotos" },
            ...(counts.failed ? [{ href: withQuery(BASE, { q: q || undefined, status: "failed" }), label: `Photo problems (${counts.failed})`, active: status === "failed" }] : []),
          ]}
        />
        <form action={BASE} role="search" className="flex gap-2">
          {status && <input type="hidden" name="status" value={status} />}
          <label htmlFor="drop-q" className="sr-only">
            Search products
          </label>
          <input id="drop-q" name="q" defaultValue={q} placeholder="Search name, code or brand" className={`${inputClass} w-full lg:w-72`} />
          <button type="submit" className={buttonClass({ variant: "outline" })}>
            Search
          </button>
        </form>
      </div>

      {/* Outside the list so its result message stays after an edit empties this view. */}
      {counts.all > 0 && (
        <div className={`${adminCard} p-0`}>
          <BulkBar total={total} q={q} status={status} />
        </div>
      )}

      {items.length === 0 ? (
        <EmptyState>
          {counts.all === 0 ? (
            <>
              No products yet.{" "}
              <Link href={`${BASE}/import`} className="font-semibold underline underline-offset-2">
                Import a sheet
              </Link>{" "}
              or{" "}
              <Link href={`${BASE}/new`} className="font-semibold underline underline-offset-2">
                add one
              </Link>
              .
            </>
          ) : (
            "No products match."
          )}
        </EmptyState>
      ) : (
        <section className={`${adminCard} p-0`}>
          <p className="px-5 pb-3 pt-4 text-sm text-muted">
            {total} product{total === 1 ? "" : "s"}
            {pages > 1 && ` · page ${page} of ${pages} (Select all ticks this page)`}
          </p>
          <ul className="divide-y divide-line border-t border-line">
            {items.map((p) => (
              <li key={p._id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:flex-nowrap sm:px-5">
                <input
                  type="checkbox"
                  form={BULK_FORM}
                  name="ids"
                  value={p._id}
                  aria-label={`Select ${p.title}`}
                  className="h-5 w-5 shrink-0 rounded accent-plum-700"
                />
                <Link href={`${BASE}/${p._id}`} className="shrink-0">
                  {p.images[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element -- stored upload
                    <img src={p.images[0]} alt="" loading="lazy" className="h-14 w-14 rounded-lg bg-surface-2 object-cover" />
                  ) : (
                    <span className="flex h-14 w-14 items-center justify-center rounded-lg bg-surface-2 text-center text-[10px] leading-tight text-muted">
                      {p.pendingImages.length ? "Photo waiting" : p.failedImages.length ? "Photo failed" : "No photo"}
                    </span>
                  )}
                </Link>
                <div className="min-w-0 flex-1">
                  <Link href={`${BASE}/${p._id}`} className="line-clamp-2 font-medium hover:underline">
                    {p.title}
                  </Link>
                  <p className="text-xs text-muted">
                    {p.code}
                    {p.brand && ` · ${p.brand}`}
                    {p.live && !p.publishError && p.product && <span className="font-medium text-plum-700 dark:text-plum-300"> · In inventory</span>}
                  </p>
                  {p.live && p.publishError && <p className="text-xs font-medium text-red-600 dark:text-red-400">Not in inventory: {p.publishError}</p>}
                </div>
                <div className="w-28 text-right text-sm tabular-nums">
                  <p className="font-semibold">{dropPrice(p.price, p.currency)}</p>
                  {p.comparePrice ? <p className="text-xs text-muted line-through">{dropPrice(p.comparePrice, p.currency)}</p> : null}
                </div>
                <span
                  className={`w-16 shrink-0 rounded-full px-2 py-0.5 text-center text-xs font-semibold ${
                    p.live ? "bg-plum-900 text-white dark:bg-plum-300 dark:text-plum-950" : "bg-surface-2 text-muted"
                  }`}
                >
                  {p.live ? "Live" : "Hidden"}
                </span>
                <div className="flex shrink-0 items-center gap-1">
                  <InlineAction action={toggleDropLiveAction} fields={{ id: p._id }} label={p.live ? "Hide" : "Make live"} variant="ghost" />
                  <Link href={`${BASE}/${p._id}`} className="h-9 rounded-xl px-3 text-sm font-semibold leading-9 hover:bg-surface-2">
                    Edit
                  </Link>
                  <InlineAction action={deleteDropProductAction} fields={{ id: p._id, from: "list" }} label="Delete" confirm="Delete?" variant="danger" />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {pages > 1 && (
        <nav aria-label="Pagination" className="flex items-center justify-center gap-2">
          {page > 1 ? (
            <Link href={href({ page: page - 1 })} className={buttonClass({ variant: "outline" })}>
              ← Previous
            </Link>
          ) : null}
          <span className="px-3 text-sm text-muted">
            Page {page} of {pages}
          </span>
          {page < pages ? (
            <Link href={href({ page: page + 1 })} className={buttonClass({ variant: "outline" })}>
              Next →
            </Link>
          ) : null}
        </nav>
      )}
    </div>
  );
}

export default function AdminDropshippingPage({ searchParams }) {
  return (
    <>
      <AdminHeader
        title="Instagram Dropshipping"
        description="Products for Instagram dropshipping. Not shown to buyers yet."
        action={
          <div className="flex gap-2">
            <Link href={`${BASE}/import`} className={buttonClass({ variant: "outline" })}>
              Import sheet
            </Link>
            <Link href={`${BASE}/new`} className={buttonClass()}>
              Add product
            </Link>
          </div>
        }
      />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface-2" />}>
        <DropList searchParams={searchParams} />
      </Suspense>
    </>
  );
}
