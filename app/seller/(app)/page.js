import { Suspense } from "react";
import Link from "next/link";
import ShellIcon from "@/components/dashboard/shell/icons";
import OrderStatusBadge from "@/components/orders/OrderStatusBadge";
import Alert from "@/components/ui/Alert";
import { buttonClass } from "@/components/ui/Button";
import { requireSeller } from "@/lib/auth/dal";
import { getSellerHome } from "@/lib/seller";
import { formatDate, formatPKR } from "@/lib/format";
import { SellerHeader, card, placeLabel, VerifyIdentityNotice } from "./ui";

export const metadata = { title: "Seller home" };

/** @param {{ label: string, value: string|number, sub?: string, href?: string, icon: string }} props */
function Stat({ label, value, sub, href, icon }) {
  const body = (
    <>
      <span className="flex items-center gap-2 text-sm text-muted">
        <ShellIcon name={icon} className="h-4 w-4" />
        {label}
      </span>
      <span className="mt-2 block text-2xl font-semibold tabular-nums">{value}</span>
      {sub && <span className="mt-0.5 block text-xs text-muted">{sub}</span>}
    </>
  );
  return href ? (
    <Link href={href} className={`${card} block transition-colors hover:bg-surface-2`}>
      {body}
    </Link>
  ) : (
    <div className={card}>{body}</div>
  );
}

async function Home({ searchParams }) {
  const seller = await requireSeller("/seller");
  const [h, sp] = await Promise.all([getSellerHome(seller.id), searchParams]);
  const first = seller.name.split(/\s+/)[0];

  return (
    <>
      <SellerHeader
        title={`Welcome, ${first}`}
        description="Your products, and the orders buyers place for them."
        action={
          <Link href="/seller/products/new" className={buttonClass({ size: "md" })}>
            <ShellIcon name="plus" className="h-4 w-4" />
            Add product
          </Link>
        }
      />

      <VerifyIdentityNotice status={seller.verification} className="mb-5" />
      {sp.welcome && (
        <Alert tone="success" className="mb-5">
          Your seller account is ready. Add your first product: Flip Baz reviews it (usually within a working day), then buyers can order it. You&apos;ll see orders here once a buyer pays.
        </Alert>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {h.toConfirm > 0 ? (
          <Stat label="To confirm" value={h.toConfirm} sub="New paid orders: confirm or decline" href="/seller/orders?tab=confirm" icon="bell" />
        ) : (
          <Stat label="To ship" value={h.toShip} sub="Placed, waiting for you" href="/seller/orders?tab=ship" icon="box" />
        )}
        <Stat label="Shipped" value={h.shipped} sub="On the way" href="/seller/orders?tab=shipped" icon="truck" />
        <Stat label="Sales this month" value={formatPKR(h.monthSales)} sub={`${h.monthOrders} ${h.monthOrders === 1 ? "order" : "orders"}`} icon="trend" />
        <Stat label="Products" value={h.products} sub={h.inReview ? `${h.activeProducts} live · ${h.inReview} in review` : `${h.activeProducts} live for buyers`} href="/seller/products" icon="catalog" />
      </div>

      <section aria-labelledby="recent-heading" className={`${card} mt-5`}>
        <div className="flex items-center justify-between gap-3">
          <h2 id="recent-heading" className="text-base font-semibold">
            Latest orders
          </h2>
          <Link href="/seller/orders?tab=all" className="text-sm font-semibold text-brand-700 hover:underline dark:text-brand-400">
            All orders
          </Link>
        </div>
        {h.recent.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-line p-8 text-center text-sm text-muted">
            {h.products === 0 ? (
              <>
                No orders yet.{" "}
                <Link href="/seller/products/new" className="font-semibold text-brand-700 underline dark:text-brand-400">
                  Add a product
                </Link>{" "}
                so buyers can order it.
              </>
            ) : (
              "No orders yet. They show up here as soon as a buyer's payment is confirmed."
            )}
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {h.recent.map((o) => (
              <li key={o._id}>
                <Link href={`/seller/orders/${o._id}`} className="flex items-center gap-3 py-3 hover:opacity-80">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{o.items.map((i) => `${i.qty} × ${i.title}`).join(", ")}</span>
                    <span className="block truncate text-xs text-muted">
                      {o.orderNumber} · {o.customerName}, {placeLabel(o)} · {formatDate(o.createdAt)}
                    </span>
                  </span>
                  <span className="hidden text-sm font-semibold tabular-nums sm:block">{formatPKR(o.subtotal)}</span>
                  <OrderStatusBadge status={o.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

export default function SellerHomePage({ searchParams }) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface-2" />}>
      <Home searchParams={searchParams} />
    </Suspense>
  );
}
