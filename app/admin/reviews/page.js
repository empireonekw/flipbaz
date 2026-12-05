import { Suspense } from "react";
import Link from "next/link";
import ProductReviewForm from "./ProductReviewForm";
import { AdminHeader, EmptyState, adminCard } from "@/components/admin/AdminUI";
import { requireAdmin } from "@/lib/auth/dal";
import { listProductsForReview } from "@/lib/admin/products";
import { formatDateTime, formatPKR } from "@/lib/format";

export const metadata = { title: "Product reviews · Admin" };

async function Queue() {
  await requireAdmin();
  const items = await listProductsForReview();
  if (!items.length) return <EmptyState>No seller products waiting for review.</EmptyState>;

  return (
    <ul className="space-y-4">
      {items.map((p) => (
        <li key={p._id} className={adminCard}>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                <span className="rounded-full bg-accent-100 px-2 py-0.5 font-semibold text-accent-800 dark:bg-accent-900/40 dark:text-accent-200">
                  {p.reviewedAt ? "Edited, re-review" : "New product"}
                </span>
                <span>Sent {formatDateTime(p.submittedAt ?? p.createdAt)}</span>
              </div>
              <h2 className="mt-2 text-lg font-semibold leading-snug">{p.title}</h2>
              <p className="mt-0.5 text-sm text-muted">
                by{" "}
                <Link href={`/admin/sellers/${p.seller?._id}`} className="font-medium text-ink underline-offset-2 hover:underline">
                  {p.seller?.storeName || p.seller?.name}
                </Link>{" "}
                · {p.category?.name ?? "No category"} · SKU {p.sku}
              </p>

              {p.images?.length > 0 && (
                <ul className="mt-4 flex gap-2 overflow-x-auto pb-1">
                  {p.images.map((src) => (
                    <li key={src} className="shrink-0">
                      <a href={src} target="_blank" rel="noopener noreferrer" title="Open full size">
                        {/* eslint-disable-next-line @next/next/no-img-element -- uploaded photos at review time */}
                        <img src={src} alt="" className="h-28 w-28 rounded-xl border border-line object-cover" />
                      </a>
                    </li>
                  ))}
                </ul>
              )}

              <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                <div>
                  <dt className="text-muted">Price to buyers</dt>
                  <dd className="font-semibold">{formatPKR(p.costPrice)}</dd>
                </div>
                <div>
                  <dt className="text-muted">Suggested resale</dt>
                  <dd className="font-semibold">{formatPKR(p.suggestedRetailPrice)}</dd>
                </div>
                <div>
                  <dt className="text-muted">Sizes</dt>
                  <dd className="font-medium">{p.sizes?.join(", ") || "—"}</dd>
                </div>
                <div>
                  <dt className="text-muted">Colours</dt>
                  <dd className="font-medium">{p.colors?.join(", ") || "—"}</dd>
                </div>
              </dl>
              <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-muted">{p.description}</p>
            </div>

            <div className="lg:border-l lg:border-line lg:pl-5">
              <ProductReviewForm productId={p._id} />
              <p className="mt-3 text-xs text-muted">Check the photos are real and clear, the price is sensible, and nothing is fake or prohibited.</p>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Seller products waiting for approval before buyers can see them. */
export default function ProductReviewsPage() {
  return (
    <>
      <AdminHeader title="Product reviews" description="Seller products wait here until you approve them. Only approved products show to buyers." />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface-2" />}>
        <Queue />
      </Suspense>
    </>
  );
}
