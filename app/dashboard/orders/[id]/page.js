import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import OrderPaymentForm from "./OrderPaymentForm";
import SaleForm from "./SaleForm";
import CancelOrderButton from "./CancelOrderButton";
import OrderStatusBadge from "@/components/orders/OrderStatusBadge";
import OrderTimeline from "@/components/orders/OrderTimeline";
import OrderProgress from "@/components/orders/OrderProgress";
import { QcVideo } from "@/components/orders/QcPanel";
import QcReview from "./QcReview";
import CopyText from "@/components/dashboard/CopyText";
import { DashboardBanner } from "@/components/dashboard/MembershipBanner";
import Alert from "@/components/ui/Alert";
import { requireBuyer } from "@/lib/auth/dal";
import { canBuyerCancel, getBuyerOrder } from "@/lib/orders";
import { getPaymentAccounts } from "@/lib/payments";
import { formatDateTime, formatPKR } from "@/lib/format";
import { PAYMENT_METHOD_LABELS } from "@/lib/models/constants";
import { isInternational } from "@/lib/shipping";

export const metadata = { title: "Order details" };

const one = (v) => (Array.isArray(v) ? v[0] : v);
const card = "rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-sm sm:p-6";

/** Payment block: status, rejection reason, and a pay form when needed. */
function PaymentSection({ order, payment }) {
  const needsPayment = order.status === "PENDING_PAYMENT" && (!payment || payment.status === "REJECTED");
  return (
    <section aria-labelledby="payment-heading" className={card}>
      <h2 id="payment-heading" className="text-base font-semibold">
        Payment
      </h2>
      {payment && (
        <dl className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted">Status</dt>
            <dd className="font-semibold">
              {payment.status === "PENDING" ? "Waiting for review" : payment.status === "APPROVED" ? "Approved" : "Rejected"}
            </dd>
          </div>
          <div>
            <dt className="text-muted">Amount</dt>
            <dd className="font-semibold">{formatPKR(payment.amount)}</dd>
          </div>
          <div>
            <dt className="text-muted">Method</dt>
            <dd className="font-semibold">{PAYMENT_METHOD_LABELS[payment.method]}</dd>
          </div>
          <div>
            <dt className="text-muted">Transaction ID</dt>
            <dd className="font-mono font-semibold">{payment.transactionId || "Not given"}</dd>
          </div>
          {payment.screenshotUrl && (
            <div>
              <dt className="text-muted">Screenshot</dt>
              <dd>
                <a href={payment.screenshotUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand-700 underline dark:text-brand-400">
                  View your upload
                </a>
              </dd>
            </div>
          )}
        </dl>
      )}
      {payment?.status === "REJECTED" && (
        <Alert tone="error" className="mt-4">
          We couldn&apos;t verify this payment{payment.adminNote ? `: ${payment.adminNote}` : ""}. Please pay again below.
        </Alert>
      )}
      {needsPayment && (
        <div className="mt-5">
          <OrderPaymentForm orderId={order._id} amount={order.total} accounts={getPaymentAccounts()} />
        </div>
      )}
    </section>
  );
}

async function OrderDetail({ params, searchParams }) {
  const buyer = await requireBuyer("/dashboard/orders");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const found = await getBuyerOrder(buyer.id, id);
  if (!found) notFound();
  const { order, payment } = found;

  return (
    <>
      <Link href="/dashboard/orders" className="text-sm font-semibold text-brand-700 hover:underline dark:text-brand-400">
        ← All orders
      </Link>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="font-mono text-2xl font-semibold tracking-tight">{order.orderNumber}</h1>
        <OrderStatusBadge status={order.status} />
      </div>
      <p className="mt-1 text-sm text-muted">
        Ordered {formatDateTime(order.createdAt)} · {order.marketplace}
        {order.marketplaceOrderRef ? ` order ${order.marketplaceOrderRef}` : ""}
      </p>

      {one(sp.placed) && (
        <Alert tone="success" className="mt-5">
          <strong>Order sent.</strong> Once we approve your payment it&apos;s placed and production starts. Track every step here.
        </Alert>
      )}
      {one(sp.paid) && payment?.status === "PENDING" && (
        <Alert tone="success" className="mt-5">
          Payment submitted. We&apos;ll confirm it shortly.
        </Alert>
      )}

      {order.status !== "CANCELLED" && (
        <div className={`${card} mt-5`}>
          <OrderProgress status={order.status} />
          {order.status === "PENDING_PAYMENT" && <p className="mt-3 text-sm text-muted">Your order is placed as soon as we approve your payment.</p>}
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-5">
          {order.status === "QC_PASSED" && order.qc?.status === "WAITING" && order.qc.video && (
            <section aria-labelledby="qc-heading" className={`${card} border-accent-300 ring-2 ring-accent-200/60 dark:border-accent-800 dark:ring-accent-900/40`}>
              <h2 id="qc-heading" className="text-base font-semibold">
                Check the quality-check video
              </h2>
              <p className="mb-3 mt-1 text-sm text-muted">This is your product, made and ready. Approve it to ship, or ask for a remake if something isn&apos;t right.</p>
              <QcVideo src={order.qc.video} />
              <div className="mt-4">
                <QcReview orderId={order._id} />
              </div>
            </section>
          )}
          {order.status === "IN_PRODUCTION" && order.qc?.status === "REMAKE" && (
            <Alert tone="info">
              <strong className="font-semibold">Remake in progress.</strong> You asked: “{order.qc.note}”. You&apos;ll get a new quality-check video to approve.
            </Alert>
          )}
          {order.trackingNumber && (
            <section aria-labelledby="tracking-heading" className={`${card} border-brand-200 dark:border-brand-800`}>
              <h2 id="tracking-heading" className="text-base font-semibold">
                Tracking
              </h2>
              <p className="mt-2 text-sm text-muted">Share this with your customer.</p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <span className="rounded-lg bg-surface-2 px-3 py-1.5 text-sm font-semibold">{order.courier || "Courier"}</span>
                <span className="font-mono text-base font-semibold">{order.trackingNumber}</span>
                <CopyText value={order.trackingNumber} label="tracking number" />
              </div>
            </section>
          )}

          {order.qc?.video && order.qc.status === "APPROVED" && (
            <details className={card}>
              <summary className="cursor-pointer text-base font-semibold">Quality-check video (approved)</summary>
              <div className="mt-3">
                <QcVideo src={order.qc.video} />
              </div>
            </details>
          )}

          <section aria-labelledby="items-heading" className={card}>
            <h2 id="items-heading" className="text-base font-semibold">
              Items
            </h2>
            <ul className="mt-3 divide-y divide-line">
              {order.items.map((it) => (
                <li key={it._id} className="flex gap-3 py-3">
                  <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-surface-2">
                    {it.image && <Image src={it.image} alt="" fill sizes="56px" className="object-cover" />}
                  </div>
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="font-semibold">{it.title}</p>
                    <p className="text-muted">
                      {[it.variant?.size, it.variant?.color].filter(Boolean).join(" · ") || "Standard"} · Qty {it.qty} ·{" "}
                      {formatPKR(it.unitPrice)} each
                    </p>
                  </div>
                  <p className="shrink-0 font-semibold">{formatPKR(it.unitPrice * it.qty)}</p>
                </li>
              ))}
            </ul>
            <dl className="mt-2 space-y-1 border-t border-line pt-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Subtotal</dt>
                <dd>{formatPKR(order.subtotal)}</dd>
              </div>
              {order.serviceCharge > 0 && (
                <div className="flex justify-between">
                  <dt className="text-muted">Service charge</dt>
                  <dd>{formatPKR(order.serviceCharge)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-muted">Shipping</dt>
                <dd>{formatPKR(order.shippingFee)}</dd>
              </div>
              <div className="flex justify-between text-base font-semibold">
                <dt>Total</dt>
                <dd>{formatPKR(order.total)}</dd>
              </div>
            </dl>
          </section>

          <PaymentSection order={order} payment={payment} />
        </div>

        <div className="space-y-5">
          <section aria-labelledby="status-heading" className={card}>
            <h2 id="status-heading" className="mb-4 text-base font-semibold">
              Status
            </h2>
            <OrderTimeline status={order.status} history={order.statusHistory} />
          </section>

          <section aria-labelledby="customer-heading" className={card}>
            <h2 id="customer-heading" className="text-base font-semibold">
              Deliver to
            </h2>
            <address className="mt-2 text-sm not-italic">
              <span className="font-semibold">{order.customerName}</span>
              <br />
              {order.customerPhone}
              <br />
              {order.address}
              <br />
              {order.city}
              {order.postalCode ? ` ${order.postalCode}` : ""}
              {isInternational(order.country) && (
                <>
                  <br />
                  <span className="font-semibold">{order.country}</span>
                </>
              )}
            </address>
            {order.notes && <p className="mt-3 text-sm text-muted">Notes: {order.notes}</p>}
          </section>

          {order.status !== "CANCELLED" && (
            <section aria-labelledby="sale-heading" className={card}>
              <h2 id="sale-heading" className="text-base font-semibold">
                Your sale
              </h2>
              <p className="mt-1 text-sm text-muted">Only you see this. It powers your profit in Analytics.</p>
              <SaleForm orderId={order._id} orderTotal={order.total} salePrice={order.salePrice} marketplaceFees={order.marketplaceFees} />
            </section>
          )}

          {canBuyerCancel(order, payment) && (
            <div className="px-1">
              <CancelOrderButton orderId={order._id} />
            </div>
          )}
        </div>
      </div>
    </>
  );
}

export default function OrderDetailPage({ params, searchParams }) {
  return (
    <>
      <DashboardBanner />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-[var(--radius-card)] bg-surface-2" />}>
        <OrderDetail params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}
