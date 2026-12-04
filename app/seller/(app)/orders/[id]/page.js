import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import OrderUpdateForm from "@/app/admin/orders/[id]/OrderUpdateForm";
import OrderStatusBadge from "@/components/orders/OrderStatusBadge";
import { updateSellerOrderAction } from "../../actions";
import { requireSeller } from "@/lib/auth/dal";
import { getSellerOrder } from "@/lib/seller";
import { COURIERS, sellerNextStatuses } from "@/lib/admin/orders";
import { ORDER_STATUS_LABELS } from "@/lib/models/constants";
import { formatDateTime, formatPKR } from "@/lib/format";
import { card } from "../../ui";

export const metadata = { title: "Order" };

async function SellerOrder({ params }) {
  const seller = await requireSeller("/seller/orders");
  const { id } = await params;
  const order = await getSellerOrder(seller.id, id);
  if (!order) notFound();
  const next = sellerNextStatuses(order.status);

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-normal tracking-tight sm:text-3xl">{order.orderNumber}</h1>
          <p className="mt-1 text-sm text-muted">Placed {formatDateTime(order.createdAt)}</p>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>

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
            <p className="mt-2 flex justify-between border-t border-line pt-3 text-sm">
              <span className="text-muted">Your sale (items)</span>
              <span className="font-semibold tabular-nums">{formatPKR(order.subtotal)}</span>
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
          <section aria-labelledby="update-heading" className={card}>
            <h2 id="update-heading" className="mb-3 text-base font-semibold">
              Update the order
            </h2>
            <OrderUpdateForm order={order} nextStatuses={next} couriers={COURIERS} action={updateSellerOrderAction} />
            <p className="mt-3 text-xs text-muted">The buyer sees every update. To cancel an order, contact Flip Baz support.</p>
          </section>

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
