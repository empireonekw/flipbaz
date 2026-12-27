import { Suspense } from "react";
import Link from "next/link";
import ShopShippingForm from "@/components/shipping/ShopShippingForm";
import { requireSeller } from "@/lib/auth/dal";
import { getShippingFees } from "@/lib/settings";
import { getShopShipping, productsWithOwnShipping } from "@/lib/shipping-rules";
import { describeShipping } from "@/lib/shipping";
import { saveShopShippingAction } from "../actions";
import { SellerHeader, card } from "../ui";

export const metadata = { title: "Shipping" };

async function Shipping() {
  const seller = await requireSeller("/seller/shipping");
  const [rule, fees, own] = await Promise.all([getShopShipping(seller.id), getShippingFees(), productsWithOwnShipping(seller.id)]);
  return (
    <>
      <ShopShippingForm action={saveShopShippingAction} rule={rule} fees={fees} />
      <section className={`${card} mt-6`}>
        <h2 className="text-base font-semibold">Products with different shipping</h2>
        {own.total ? (
          <>
            <p className="mt-1 text-sm text-muted">These don&apos;t follow your shop setting above.</p>
            <ul className="mt-3 divide-y divide-line">
              {own.items.map((p) => (
                <li key={p._id} className="py-3">
                  <Link href={`/seller/products/${p._id}`} className="font-medium underline-offset-2 hover:underline">
                    {p.title}
                  </Link>
                  <p className="text-sm text-muted">{describeShipping(p.shipping, fees)}</p>
                </li>
              ))}
            </ul>
            {own.total > own.items.length && <p className="mt-2 text-sm text-muted">And {own.total - own.items.length} more.</p>}
          </>
        ) : (
          <p className="mt-1 text-sm text-muted">None. To change one product only, open it in My products and choose &ldquo;Different for this product&rdquo; under Shipping.</p>
        )}
      </section>
    </>
  );
}

export default function SellerShippingPage() {
  return (
    <>
      <SellerHeader title="Shipping" description="Set it once here for all your products. The shipping the buyer pays goes to you." />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface-2" />}>
        <Shipping />
      </Suspense>
    </>
  );
}
