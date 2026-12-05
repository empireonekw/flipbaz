import { Suspense } from "react";
import Link from "next/link";
import MarkPaidForm from "./MarkPaidForm";
import { AdminHeader, EmptyState, adminCard } from "@/components/admin/AdminUI";
import { requireAdmin } from "@/lib/auth/dal";
import { PAYOUT_METHODS, listRecentPayouts, listSellersDue } from "@/lib/payouts";
import { SELLER_PAYOUT_HOLD_DAYS } from "@/lib/marketplace";
import { formatDate, formatDateTime, formatPKR } from "@/lib/format";

export const metadata = { title: "Seller payouts · Admin" };

async function Payouts() {
  await requireAdmin();
  const [{ due, onHoldTotal, onHoldOrders }, recent] = await Promise.all([listSellersDue(), listRecentPayouts()]);
  const dueTotal = due.reduce((n, d) => n + d.amount, 0);
  // What Flip Baz keeps on these orders: the buyers' service charges (+ any older % fees).
  const feeTotal = due.reduce((n, d) => n + (d.serviceCharges ?? 0) + (d.commission ?? 0), 0);

  return (
    <>
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className={adminCard}>
          <p className="text-sm text-muted">To pay now</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{formatPKR(dueTotal)}</p>
          <p className="text-xs text-muted">
            {due.length} {due.length === 1 ? "seller" : "sellers"}
          </p>
        </div>
        <div className={adminCard}>
          <p className="text-sm text-muted">Flip Baz keeps on these</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-brand-700 dark:text-brand-400">{formatPKR(feeTotal)}</p>
          <p className="text-xs text-muted">Service charges paid by buyers</p>
        </div>
        <div className={adminCard}>
          <p className="text-sm text-muted">Still on hold</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{formatPKR(onHoldTotal)}</p>
          <p className="text-xs text-muted">
            {onHoldOrders} delivered {onHoldOrders === 1 ? "order" : "orders"} inside the {SELLER_PAYOUT_HOLD_DAYS}-day hold
          </p>
        </div>
      </div>

      {due.length === 0 ? (
        <EmptyState>No seller payouts are due right now.</EmptyState>
      ) : (
        <ul className="space-y-4">
          {due.map((d) => {
            const acc = d.seller?.payoutAccount;
            return (
              <li key={d._id} className={adminCard}>
                <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,1fr)_18rem]">
                  <div className="min-w-0">
                    <Link href={`/admin/sellers/${d._id}`} className="text-lg font-semibold hover:underline">
                      {d.seller?.storeName || d.seller?.name || "Seller"}
                    </Link>
                    <p className="text-sm text-muted">
                      {d.seller?.name} · {d.seller?.phone || d.seller?.email}
                    </p>
                    <p className="mt-3 text-3xl font-semibold tabular-nums">{formatPKR(d.amount)}</p>
                    <p className="text-sm text-muted">
                      {d.orders} delivered {d.orders === 1 ? "order" : "orders"} · Flip Baz keeps {formatPKR((d.serviceCharges ?? 0) + (d.commission ?? 0))} · payable since {formatDate(d.since)}
                    </p>
                    <div className="mt-4 rounded-xl bg-surface-2/60 p-3 text-sm">
                      {acc?.method ? (
                        <>
                          <p className="font-medium">Send to: {PAYOUT_METHODS[acc.method]}</p>
                          <p className="mt-0.5 font-mono">{acc.accountNumber}</p>
                          <p className="text-muted">
                            {acc.accountTitle}
                            {acc.bankName ? ` · ${acc.bankName}` : ""}
                          </p>
                        </>
                      ) : (
                        <p className="text-red-700 dark:text-red-300">This seller hasn&apos;t added a payout account yet. Ask them to add one on their Earnings page.</p>
                      )}
                    </div>
                  </div>
                  <div className="md:border-l md:border-line md:pl-5">
                    <MarkPaidForm sellerId={d._id} disabled={!acc?.method} />
                    <p className="mt-2 text-xs text-muted">Send the money first, then record it. {d.orders === 1 ? "This marks the order as paid." : `This marks all ${d.orders} orders as paid.`}</p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <section aria-labelledby="history-heading" className={`${adminCard} mt-6`}>
        <h2 id="history-heading" className="text-base font-semibold">
          Recent payouts
        </h2>
        {recent.length === 0 ? (
          <p className="mt-2 text-sm text-muted">None yet.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line text-sm">
            {recent.map((p) => (
              <li key={p._id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span>
                  <span className="font-medium">{p.seller?.storeName || p.seller?.name}</span>
                  <span className="text-muted">
                    {" "}
                    · {formatDateTime(p.paidAt)} · {PAYOUT_METHODS[p.method]} · Ref {p.reference} · {p.orders.length} {p.orders.length === 1 ? "order" : "orders"}
                  </span>
                </span>
                <span className="font-semibold tabular-nums">{formatPKR(p.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

/** Money owed to sellers (delivered + hold period passed) and payout history. */
export default function SellerPayoutsPage() {
  return (
    <>
      <AdminHeader
        title="Seller payouts"
        description={`Buyers pay Flip Baz. ${SELLER_PAYOUT_HOLD_DAYS} days after delivery, each seller's share (product price + shipping) shows here to pay. Flip Baz keeps the service charge.`}
      />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface-2" />}>
        <Payouts />
      </Suspense>
    </>
  );
}
