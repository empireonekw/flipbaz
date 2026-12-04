import { Suspense } from "react";
import Link from "next/link";
import ProductForm from "@/app/admin/products/ProductForm";
import { saveSellerProductAction } from "../../actions";
import { requireSeller } from "@/lib/auth/dal";
import { listCategoriesForForm } from "@/lib/seller";
import { MAX_PRODUCT_IMAGES } from "@/lib/admin/products";
import { SellerHeader, card } from "../../ui";

export const metadata = { title: "Add product" };

async function NewProduct() {
  await requireSeller("/seller/products/new");
  const categories = await listCategoriesForForm();
  if (!categories.length) return <p className="text-muted">Categories aren&apos;t set up yet. Please contact Flip Baz support.</p>;
  return (
    <div className={card}>
      <ProductForm seller action={saveSellerProductAction} categories={categories} maxImages={MAX_PRODUCT_IMAGES} />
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
        <SellerHeader title="Add a product" description="Buyers see it in the Flip Baz catalog as soon as you save it (with “Show it to buyers” ticked)." />
        <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface-2" />}>
          <NewProduct />
        </Suspense>
      </div>
    </>
  );
}
