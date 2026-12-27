import { Suspense } from "react";
import Link from "next/link";
import ProductForm from "@/app/admin/products/ProductForm";
import { saveSellerProductAction } from "../../actions";
import { requireSeller } from "@/lib/auth/dal";
import { getShippingFees } from "@/lib/settings";
import { getShopShipping } from "@/lib/shipping-rules";
import { listCategoriesForForm } from "@/lib/seller";
import { MAX_PRODUCT_IMAGES } from "@/lib/admin/products";
import { SellerHeader, VerifyIdentityNotice, card } from "../../ui";

export const metadata = { title: "Add product" };

async function NewProduct() {
  const seller = await requireSeller("/seller/products/new");
  if (seller.verification !== "APPROVED") return <VerifyIdentityNotice status={seller.verification} />;
  const [categories, fees, shop] = await Promise.all([listCategoriesForForm(), getShippingFees(), getShopShipping(seller.id)]);
  if (!categories.length) return <p className="text-muted">Categories aren&apos;t set up yet. Please contact Flip Baz support.</p>;
  return (
    <div className={card}>
      <ProductForm seller action={saveSellerProductAction} categories={categories} fees={fees} shop={shop} maxImages={MAX_PRODUCT_IMAGES} />
    </div>
  );
}

export default function NewSellerProductPage() {
  return (
    <>
      <Link href="/seller/products" className="text-sm font-semibold text-brand-700 hover:underline dark:text-brand-400">
        ← My products
      </Link>
      <div className="mt-3">
        <SellerHeader title="Add a product" description="Flip Baz reviews it (usually within a working day), then buyers can see and order it." />
        <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface-2" />}>
          <NewProduct />
        </Suspense>
      </div>
    </>
  );
}
