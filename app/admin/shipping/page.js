import { Suspense } from "react";
import Link from "next/link";
import { AdminHeader, adminCard } from "@/components/admin/AdminUI";
import { requireAdmin } from "@/lib/auth/dal";
import { getShippingFees } from "@/lib/settings";
import { listShippingRules } from "@/lib/shipping-rules";
import { describeShipping } from "@/lib/shipping";
import ZoneFeesForm from "./ZoneFeesForm";

export const metadata = { title: "Shipping · Admin" };

/** One group of special settings, each row linking to where it is changed. */
function Rules({ title, empty, rows, more = 0 }) {
  return (
    <section className={`${adminCard} mt-5`}>
      <h2 className="text-base font-semibold">{title}</h2>
      {rows.length ? (
        <ul className="mt-3 divide-y divide-line">
          {rows.map((r) => (
            <li key={r.href} className="flex items-center justify-between gap-4 py-3">
              <div className="min-w-0">
                <p className="truncate font-medium">{r.name}</p>
                <p className="text-sm text-muted">{r.text}</p>
              </div>
              <Link href={r.href} className="shrink-0 text-sm font-semibold underline underline-offset-2">
                Change<span className="sr-only"> {r.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-muted">{empty}</p>
      )}
      {more > 0 && <p className="mt-2 text-sm text-muted">And {more} more.</p>}
    </section>
  );
}

async function Shipping() {
  await requireAdmin();
  const [fees, { categories, shops, products }] = await Promise.all([getShippingFees(), listShippingRules()]);
  return (
    <>
      <section className={adminCard}>
        <h2 className="text-base font-semibold">Normal prices</h2>
        <p className="mb-4 mt-1 text-sm text-muted">What buyers pay per order, by where their customer lives. Used unless a product, shop or category below has its own price.</p>
        <ZoneFeesForm fees={fees} />
      </section>
      <Rules
        title="Categories with their own shipping"
        empty="None. To set one, open a category and use its Shipping box."
        rows={categories.map((c) => ({ href: `/admin/categories/${c._id}`, name: c.name, text: describeShipping(c, fees) }))}
      />
      <Rules
        title="Sellers' shops"
        empty="No seller has set their own shipping yet."
        rows={shops.map((s) => ({ href: `/admin/sellers/${s._id}#shipping`, name: s.storeName || s.name, text: describeShipping(s.shopShipping, fees) }))}
      />
      <Rules
        title="Products with their own shipping"
        empty="None. To set one, open a product and choose “Different for this product”."
        rows={products.items.map((p) => ({ href: `/admin/products/${p._id}`, name: p.title, text: describeShipping(p.shipping, fees) }))}
        more={products.total - products.items.length}
      />
      <p className="mt-5 text-sm text-muted">Which one counts? The product&apos;s own setting first, then the seller&apos;s shop, then the category, then the normal prices.</p>
    </>
  );
}

export default function AdminShippingPage() {
  return (
    <>
      <AdminHeader title="Shipping" description="Where products are delivered, and what buyers pay for it." />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-[var(--radius-card)] bg-surface-2" />}>
        <Shipping />
      </Suspense>
    </>
  );
}
