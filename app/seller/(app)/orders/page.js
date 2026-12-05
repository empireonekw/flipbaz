import { Suspense } from "react";
import Link from "next/link";
import OrderStatusBadge from "@/components/orders/OrderStatusBadge";
import { requireSeller } from "@/lib/auth/dal";
import { SELLER_ORDER_TABS, listSellerOrders } from "@/lib/seller";
import { formatDate, formatPKR } from "@/lib/format";
import { SellerHeader, placeLabel } from "../ui";

export const metadata = { title: "Orders" };

const one = (v) => (Array.isArray(v) ? v[0] : v);

async function Orders({ searchParams }) {
  const seller = await requireSeller("/seller/orders");
  const sp = await searchParams;
  const { tab, items, counts } = await listSellerOrders(seller.id, { tab: one(sp.tab) });

  return (
    <>
      <nav aria-label="Order status" className="no-scrollbar -mx-1 mb-4 flex gap-1 overflow-x-auto px-1">
        {SELLER_ORDER_TABS.map((t) => (
          <Link
            key={t.id}
            href={`/seller/orders?tab=${t.id}`}
            aria-current={tab === t.id ? "page" : undefined}
            className={`shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium ${tab === t.id ? "bg-ink text-page" : "text-muted hover:bg-ink/5 hover:text-ink"}`}
          >
            {t.label} <span className="tabular-nums opacity-70">{counts[t.id] ?? 0}</span>
          </Link>
        ))}
      </nav>

      {items.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line p-10 text-center text-sm text-muted">
          {tab === "confirm"
            ? "No new orders to confirm. They appear here once Flip Baz confirms the buyer's payment."
            : tab === "ship"
              ? "Nothing to ship right now. Confirm new orders first, then they move here."
              : "No orders in this tab."}
        </p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
          {items.map((o) => (
            <li key={o._id}>
              <Link href={`/seller/orders/${o._id}`} className="flex items-center gap-3 p-3 hover:bg-surface-2 sm:p-4">
                {o.items[0]?.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={o.items[0].image} alt="" className="h-12 w-12 shrink-0 rounded-lg border border-line object-cover" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{o.items.map((i) => `${i.qty} × ${i.title}`).join(", ")}</span>
                  <span className="block truncate text-xs text-muted">
                    {o.orderNumber} · {o.customerName}, {placeLabel(o)} · {formatDate(o.createdAt)}
                    {o.trackingNumber ? ` · ${o.courier} ${o.trackingNumber}` : ""}
                  </span>
                </span>
                <span className="hidden text-sm font-semibold tabular-nums sm:block">{formatPKR(o.subtotal)}</span>
                {o.status === "CONFIRMED" && !o.sellerConfirmedAt ? (
                  <span className="shrink-0 rounded-full bg-accent-100 px-2.5 py-0.5 text-xs font-semibold text-accent-800 dark:bg-accent-900/40 dark:text-accent-200">
                    Confirm now
                  </span>
                ) : (
                  <OrderStatusBadge status={o.status} />
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default function SellerOrdersPage({ searchParams }) {
  return (
    <>
      <SellerHeader title="Orders" description="Orders for your products, after the buyer's payment is confirmed. You ship them to the customer." />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-surface-2" />}>
        <Orders searchParams={searchParams} />
      </Suspense>
    </>
  );
}
