import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import OrderUpdateForm from "@/app/admin/orders/[id]/OrderUpdateForm";
import OrderStatusBadge from "@/components/orders/OrderStatusBadge";
import OrderResponse from "./OrderResponse";
import OrderProgress from "@/components/orders/OrderProgress";
import QcPanel from "@/components/orders/QcPanel";
import { updateSellerOrderAction } from "../../actions";
import { requireSeller } from "@/lib/auth/dal";
import { getSellerOrder } from "@/lib/seller";
import { COURIERS, sellerNextStatuses } from "@/lib/admin/orders";
import { ORDER_STATUS_LABELS } from "@/lib/models/constants";
import { formatDate, formatDateTime, formatPKR } from "@/lib/format";
import { SELLER_PAYOUT_HOLD_DAYS, computeSellerEarning } from "@/lib/marketplace";
import { card } from "../../ui";

export const metadata = { title: "Order" };

async function SellerOrder({ params }) {
  const seller = await requireSeller("/seller/orders");
  const { id } = await params;
  const order = await getSellerOrder(seller.id, id);
  if (!order) notFound();
  const awaitingAnswer = order.status === "CONFIRMED" && !order.sellerConfirmedAt;
  const next = sellerNextStatuses(order.status, Boolean(order.sellerConfirmedAt), order.qc?.status === "APPROVED");
  const qcStep = order.status === "IN_PRODUCTION" || (order.status === "QC_PASSED" && order.qc?.status !== "APPROVED");
  // Fixed when the buyer's payment was approved; an estimate at today's rate before that.
  const earning = order.sellerEarning?.net != null ? order.sellerEarning : computeSellerEarning(order);

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-normal tracking-tight sm:text-3xl">{order.orderNumber}</h1>
          <p className="mt-1 text-sm text-muted">Ordered {formatDateTime(order.createdAt)}</p>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>

      {order.status !== "CANCELLED" && <OrderProgress status={order.status} className={`${card} mb-5`} />}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-5">
          <section aria-labelledby="items-heading" className={card}>
            <h2 id="items-heading" className="text-base font-semibold">
              What to send
            </h2>
            <ul className="mt-3 divide-y divide-line">
              {order.items.map((i) => (
                <li key={i._id} className="flex items-center gap-3 py-3">
                  {i.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={i.image} alt="" className="h-14 w-14 shrink-0 rounded-lg border border-line object-cover" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">
                      {i.qty} × {i.title}
                    </span>
                    <span className="block text-xs text-muted">
                      {[i.sku, i.variant?.size && `Size ${i.variant.size}`, i.variant?.color].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  <span className="text-sm font-semibold tabular-nums">{formatPKR(i.unitPrice * i.qty)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-2 space-y-1.5 border-t border-line pt-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Your sale (items)</dt>
                <dd className="tabular-nums">{formatPKR(earning.items)}</dd>
              </div>
              {earning.commission > 0 && (
                <div className="flex justify-between">
                  <dt className="text-muted">Flip Baz fee{earning.rate ? ` (${earning.rate}%)` : ""}</dt>
                  <dd className="tabular-nums">− {formatPKR(earning.commission)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-muted">Shipping (you ship it)</dt>
                <dd className="tabular-nums">+ {formatPKR(earning.shipping)}</dd>
              </div>
              <div className="flex justify-between border-t border-line pt-1.5 text-base">
                <dt className="font-semibold">You get</dt>
                <dd className="font-semibold tabular-nums">{order.status === "CANCELLED" ? "—" : formatPKR(earning.net)}</dd>
              </div>
            </dl>
            <p className="mt-2 text-xs text-muted">
              {earning.commission > 0 ? "" : "The buyer pays Flip Baz's service charge on top, so you get your full price plus shipping. "}
              {order.status === "CANCELLED"
                ? "Cancelled orders aren't paid out."
                : order.payout
                  ? "Paid out. See Earnings for the details."
                  : order.payoutAvailableAt
                    ? `Payable from ${formatDate(order.payoutAvailableAt)} (${SELLER_PAYOUT_HOLD_DAYS} days after delivery). Flip Baz then sends it to your payout account.`
                    : `Payable ${SELLER_PAYOUT_HOLD_DAYS} days after the order is delivered.`}
            </p>
          </section>

          <section aria-labelledby="ship-heading" className={card}>
            <h2 id="ship-heading" className="text-base font-semibold">
              Ship to
            </h2>
            <address className="mt-2 text-sm not-italic leading-relaxed">
              <span className="font-semibold">{order.customerName}</span>
              <br />
              {order.customerPhone}
              <br />
              {order.address}
              <br />
              {order.city}
              {order.postalCode ? ` ${order.postalCode}` : ""}, {order.country ?? "Pakistan"}
            </address>
            {order.notes && <p className="mt-3 rounded-lg bg-surface-2 p-3 text-sm">Note from the buyer: {order.notes}</p>}
          </section>
        </div>

        <div className="space-y-5">
          {awaitingAnswer ? (
            <section aria-labelledby="respond-heading" className={`${card} border-accent-300 ring-2 ring-accent-200/60 dark:border-accent-800 dark:ring-accent-900/40`}>
              <h2 id="respond-heading" className="mb-2 text-base font-semibold">
                New order: confirm or decline
              </h2>
              <OrderResponse orderId={order._id} />
            </section>
          ) : order.status === "CANCELLED" ? (
            <section className={card}>
              <h2 className="text-base font-semibold">Cancelled</h2>
              <p className="mt-1 text-sm text-muted">{order.declineReason ? `You declined this order: ${order.declineReason}` : "This order was cancelled."}</p>
            </section>
          ) : qcStep ? (
            <QcPanel order={order} canUpload />
          ) : (
            <>
              <QcPanel order={order} canUpload={false} />
              <section aria-labelledby="update-heading" className={card}>
                <h2 id="update-heading" className="mb-3 text-base font-semibold">
                  Update the order
                </h2>
                <OrderUpdateForm order={order} nextStatuses={next} couriers={COURIERS} action={updateSellerOrderAction} />
                <p className="mt-3 text-xs text-muted">The buyer sees every update. To cancel an order after confirming it, contact Flip Baz support.</p>
              </section>
            </>
          )}

          <section aria-labelledby="timeline-heading" className={card}>
            <h2 id="timeline-heading" className="text-base font-semibold">
              Timeline
            </h2>
            <ol className="mt-3 space-y-3">
              {[...order.statusHistory].reverse().map((h, i) => (
                <li key={i} className="text-sm">
                  <span className="font-medium">{ORDER_STATUS_LABELS[h.status]}</span>
                  <span className="text-muted">
                    {" "}
                    · {h.by} · {formatDateTime(h.at)}
                  </span>
                  {h.note && <span className="block text-muted">{h.note}</span>}
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </>
  );
}

export default function SellerOrderPage({ params }) {
  return (
    <>
      <Link href="/seller/orders" className="text-sm font-semibold text-brand-700 hover:underline dark:text-brand-400">
        ← Orders
      </Link>
      <div className="mt-3">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface-2" />}>
          <SellerOrder params={params} />
        </Suspense>
      </div>
    </>
  );
}
