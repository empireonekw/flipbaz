import { Suspense } from "react";
import Link from "next/link";
import Form from "next/form";
import { AdminHeader, EmptyState, one, FilterTabs, withQuery } from "@/components/admin/AdminUI";
import UsersTabs from "@/components/admin/UsersTabs";
import InlineAction from "@/components/admin/InlineAction";
import { buttonClass } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/Field";
import { requireAdmin } from "@/lib/auth/dal";
import { SELLER_FILTERS, countSellersByFilter, listSellers } from "@/lib/admin/sellers";
import { formatDate } from "@/lib/format";
import { setSellerActiveAction, remindUnverifiedAction } from "./actions";

export const metadata = { title: "Sellers · Admin" };

/** Verification badge per status. */
const VERIFY = {
  NOT_STARTED: { label: "ID not sent yet", cls: "bg-surface-2 text-muted" },
  SELFIE_NEEDED: { label: "Selfie not taken yet", cls: "bg-surface-2 text-muted" },
  PENDING: { label: "Verification to review", cls: "bg-accent-100 text-accent-800 dark:bg-accent-900/40 dark:text-accent-200" },
  APPROVED: { label: "Verified", cls: "bg-brand-100 text-brand-800 dark:bg-brand-950 dark:text-brand-300" },
  REJECTED: { label: "Rejected, waiting for new photos", cls: "bg-red-100 text-red-800 dark:bg-red-950/50 dark:text-red-200" },
};

async function Sellers({ searchParams }) {
  await requireAdmin();
  const sp = await searchParams;
  const q = one(sp.q) ?? "";
  const filter = SELLER_FILTERS[one(sp.v)] ? one(sp.v) : undefined;
  const [items, counts] = await Promise.all([listSellers({ q, filter }), countSellersByFilter()]);
  const all = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <>
      <Form action="/admin/sellers" role="search" className="mb-4 flex gap-2 sm:max-w-lg">
        <label htmlFor="as-q" className="sr-only">
          Search sellers
        </label>
        <input id="as-q" name="q" type="search" defaultValue={q} placeholder="Shop, name, email, phone or city" className={inputClass} />
        <button type="submit" className={buttonClass({ variant: "outline" })}>
          Search
        </button>
      </Form>
      <FilterTabs
        label="Verification"
        tabs={[
          { href: withQuery("/admin/sellers", { q: q || undefined }), label: `All (${all})`, active: !filter },
          ...Object.entries(SELLER_FILTERS).map(([k, f]) => ({
            href: withQuery("/admin/sellers", { q: q || undefined, v: k }),
            label: `${f.label} (${counts[k]})`,
            active: filter === k,
          })),
        ]}
      />
      {counts.unverified > 0 && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface-2/60 p-3 text-sm">
          <p>
            <strong>{counts.unverified}</strong> seller{counts.unverified === 1 ? " hasn't" : "s haven't"} verified yet.
          </p>
          <InlineAction action={remindUnverifiedAction} fields={{}} label="Send verify reminder" confirm={`Send a reminder to ${counts.unverified}?`} />
        </div>
      )}
      <p className="mt-3 text-sm text-muted">{items.length} {items.length === 1 ? "seller" : "sellers"}</p>
      {items.length === 0 ? (
        <div className="mt-3">
          <EmptyState>No sellers yet. They sign up on the Create account page by choosing “Seller”.</EmptyState>
        </div>
      ) : (
        <ul className="mt-3 divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
          {items.map((s) => (
            <li key={s._id} className={`flex flex-wrap items-center gap-3 p-4 ${s.isActive === false ? "bg-surface-2/50" : ""}`}>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold">
                  {s.storeName || s.name}
                  {(() => {
                    const b = VERIFY[s.sellerVerification?.status ?? "NOT_STARTED"];
                    return <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${b.cls}`}>{b.label}</span>;
                  })()}
                  {s.isActive === false && <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800 dark:bg-red-950/50 dark:text-red-200">Disabled</span>}
                </p>
                <p className="truncate text-xs text-muted">
                  {s.name} · {s.email} · {s.phone}
                  {s.city ? ` · ${s.city}` : ""} · joined {formatDate(s.createdAt)}
                </p>
              </div>
              <Link
                href={`/admin/sellers/${s._id}`}
                className={s.sellerVerification?.status === "PENDING" ? buttonClass({ size: "sm" }) : "text-sm font-semibold text-brand-700 hover:underline dark:text-brand-400"}
              >
                {s.sellerVerification?.status === "PENDING" ? "Review" : "Details"}
              </Link>
              <Link href={`/admin/products?seller=${s._id}`} className="text-sm font-semibold text-brand-700 hover:underline dark:text-brand-400">
                {s.products} {s.products === 1 ? "product" : "products"} ({s.liveProducts} live)
              </Link>
              <span className="text-sm text-muted">
                {s.orders} {s.orders === 1 ? "order" : "orders"}{s.toShip ? `, ${s.toShip} to ship` : ""}
              </span>
              <InlineAction
                action={setSellerActiveAction}
                fields={{ userId: s._id, active: s.isActive === false ? "true" : "false" }}
                label={s.isActive === false ? "Enable" : "Disable"}
                confirm={s.isActive === false ? undefined : "Disable and hide all their products?"}
                variant={s.isActive === false ? "outline" : "danger"}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default function AdminSellersPage({ searchParams }) {
  return (
    <>
      <AdminHeader title="Users" description="Sellers: accounts that list their own products and ship the orders for them." />
      <UsersTabs active="sellers" />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-[var(--radius-card)] bg-surface-2" />}>
        <Sellers searchParams={searchParams} />
      </Suspense>
    </>
  );
}
