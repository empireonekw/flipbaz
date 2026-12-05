import { Suspense } from "react";
import Link from "next/link";
import PayoutAccountForm from "./PayoutAccountForm";
import OrderStatusBadge from "@/components/orders/OrderStatusBadge";
import Alert from "@/components/ui/Alert";
import { requireSeller } from "@/lib/auth/dal";
import { PAYOUT_METHODS, getSellerEarnings } from "@/lib/payouts";
import { SELLER_COMMISSION_PERCENT } from "@/lib/marketplace";
import { formatDate, formatPKR } from "@/lib/format";
import { SellerHeader, card } from "../ui";

export const metadata = { title: "Earnings" };

function Total({ label, value, sub, strong = false }) {
  return (
    <div className={`${card} ${strong ? "border-brand-300 dark:border-brand-800" : ""}`}>
      <p className="text-sm text-muted">{label}</p>
      <p className={`mt-1 text-2xl font-semibold tabular-nums ${strong ? "text-brand-700 dark:text-brand-400" : ""}`}>{formatPKR(value)}</p>
      {sub && <p className="mt-0.5 text-xs text-muted">{sub}</p>}
    </div>
  );
}

/** Where one order's earning stands. */
function payoutState(o, now) {
  if (o.status === "CANCELLED") return "Cancelled";
  if (o.payout) return "Paid";
  if (o.status !== "DELIVERED") return "After delivery";
  if (o.payoutAvailableAt && new Date(o.payoutAvailableAt) > now) return `From ${formatDate(o.payoutAvailableAt)}`;
  return "Ready to pay";
}

async function Earnings() {
  const seller = await requireSeller("/seller/earnings");
  const e = await getSellerEarnings(seller.id);
  const now = new Date();

  return (
    <>
      {!e.account && (
        <Alert tone="warning" className="mb-5">
          Add your payout account below so Flip Baz can send your earnings.
        </Alert>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Total label="In progress" value={e.inProgress.net} sub={`${e.inProgress.n} ${e.inProgress.n === 1 ? "order" : "orders"} not delivered yet`} />
        <Total label="On hold" value={e.onHold.net} sub={e.nextReleaseAt ? `Next release ${formatDate(e.nextReleaseAt)}` : `${e.holdDays} days after delivery`} />
        <Total label="Ready to pay" value={e.available.net} sub="Flip Baz sends this to your account" strong />
        <Total label="Paid to you" value={e.paid.net} sub={`Fees paid to Flip Baz: ${formatPKR(e.paid.fee)}`} />
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section aria-labelledby="orders-heading" className={`${card} min-w-0`}>
          <h2 id="orders-heading" className="text-base font-semibold">
            Earnings by order
          </h2>
          {e.orders.length === 0 ? (
            <p className="mt-3 text-sm text-muted">No paid orders yet.</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[34rem] text-left text-sm">
                <thead className="text-xs text-muted">
                  <tr>
                    <th scope="col" className="py-2 pr-3 font-medium">Order</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">Sale</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">Fee</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">You get</th>
                    <th scope="col" className="py-2 pl-3 font-medium">Payout</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {e.orders.map((o) => (
                    <tr key={o._id}>
                      <td className="py-2.5 pr-3">
                        <Link href={`/seller/orders/${o._id}`} className="font-mono text-[13px] font-medium hover:underline">
                          {o.orderNumber}
                        </Link>
                        <span className="mt-0.5 block">
                          <OrderStatusBadge status={o.status} />
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{formatPKR(o.sellerEarning.items + o.sellerEarning.shipping)}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-muted">− {formatPKR(o.sellerEarning.commission)}</td>
                      <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{o.status === "CANCELLED" ? "—" : formatPKR(o.sellerEarning.net)}</td>
                      <td className="py-2.5 pl-3 text-xs text-muted">{payoutState(o, now)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-3 text-xs text-muted">
            Sale = your product price plus shipping. Flip Baz keeps {SELLER_COMMISSION_PERCENT}% of the product price (not the shipping). Earnings are paid {e.holdDays} days after
            delivery, so there&apos;s time to sort out any faulty-item complaint first.
          </p>
        </section>

        <div className="space-y-5">
          <section aria-labelledby="account-heading" className={card}>
            <h2 id="account-heading" className="mb-3 text-base font-semibold">
              Payout account
            </h2>
            <PayoutAccountForm account={e.account} />
          </section>

          <section aria-labelledby="payouts-heading" className={card}>
            <h2 id="payouts-heading" className="text-base font-semibold">
              Payouts received
            </h2>
            {e.payouts.length === 0 ? (
              <p className="mt-2 text-sm text-muted">None yet.</p>
            ) : (
              <ul className="mt-2 divide-y divide-line text-sm">
                {e.payouts.map((p) => (
                  <li key={p._id} className="flex items-center justify-between gap-3 py-2.5">
                    <span>
                      <span className="block font-medium">{formatDate(p.paidAt)}</span>
                      <span className="block text-xs text-muted">
                        {PAYOUT_METHODS[p.method]} · Ref {p.reference} · {p.orders.length} {p.orders.length === 1 ? "order" : "orders"}
                      </span>
                    </span>
                    <span className="font-semibold tabular-nums">{formatPKR(p.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}

/** Seller earnings: totals, per-order breakdown, payout account and payouts received. */
export default function SellerEarningsPage() {
  return (
    <>
      <SellerHeader title="Earnings" description={`Buyers pay Flip Baz. We keep ${SELLER_COMMISSION_PERCENT}% of the product price and send you the rest after delivery.`} />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface-2" />}>
        <Earnings />
      </Suspense>
    </>
  );
}
