import { Suspense } from "react";
import Link from "next/link";
import OrderForm from "./OrderForm";
import { CurrencySwitch } from "@/components/catalog/Money";
import { getShippingFees, getUsdRate } from "@/lib/settings";
import { DashboardBanner } from "@/components/dashboard/MembershipBanner";
import { buttonClass } from "@/components/ui/Button";
import { requireBuyer } from "@/lib/auth/dal";
import { getMemberAccess } from "@/lib/membership";
import { getOrderableProducts } from "@/lib/catalog";
import { getPaymentAccounts } from "@/lib/payments";

export const metadata = { title: "New order" };

const one = (v) => (Array.isArray(v) ? v[0] : v);

async function NewOrder({ searchParams }) {
  await requireBuyer("/dashboard/orders/new");
  const sp = await searchParams;
  const access = await getMemberAccess();

  if (!access.isMember) {
    return (
      <div className="rounded-[var(--radius-card)] border border-line bg-surface p-6 text-center">
        <h2 className="text-base font-semibold">Ordering needs an active membership</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted">
          {access.state === "PENDING"
            ? "Your membership payment is being reviewed. You can place orders as soon as it's approved."
            : access.state === "EXPIRED"
              ? "Renew your membership to see prices and send us orders. Your past orders are still in your history."
              : "Choose a membership plan to see wholesale prices and send us orders for your customers."}
        </p>
        <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
          {access.state !== "PENDING" && (
            <Link href="/dashboard/membership#checkout" className={buttonClass({ variant: "accent" })}>
              {access.state === "EXPIRED" ? "Renew membership" : "Choose a plan"}
            </Link>
          )}
          <Link href="/dashboard/orders" className={buttonClass({ variant: "outline" })}>
            View my orders
          </Link>
        </div>
      </div>
    );
  }

  const [products, usdRate, fees] = await Promise.all([getOrderableProducts(access), getUsdRate(), getShippingFees()]);
  return (
    <>
      <CurrencySwitch rate={usdRate} className="mb-4" />
      <OrderForm products={products} accounts={getPaymentAccounts()} fees={fees} initialProductSlug={one(sp.product)} initialQty={Number(one(sp.qty)) || 1} />
    </>
  );
}

export default function NewOrderPage({ searchParams }) {
  return (
    <>
      <DashboardBanner />
      <h1 className="text-2xl font-semibold tracking-tight">Place an order</h1>
      <p className="mt-1 mb-6 text-muted">Got a sale? Tell us what to make and where to send it.</p>
      <Suspense fallback={<div className="h-[40rem] animate-pulse rounded-[var(--radius-card)] bg-surface-2" />}>
        <NewOrder searchParams={searchParams} />
      </Suspense>
    </>
  );
}
