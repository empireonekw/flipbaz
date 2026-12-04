import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import ProductForm from "@/app/admin/products/ProductForm";
import { saveSellerProductAction } from "../../actions";
import Alert from "@/components/ui/Alert";
import { requireSeller } from "@/lib/auth/dal";
import { getSellerProduct, listCategoriesForForm } from "@/lib/seller";
import { MAX_PRODUCT_IMAGES } from "@/lib/admin/products";
import { SellerHeader, card } from "../../ui";

export const metadata = { title: "Edit product" };

const one = (v) => (Array.isArray(v) ? v[0] : v);

async function EditProduct({ params, searchParams }) {
  const seller = await requireSeller("/seller/products");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const [product, categories] = await Promise.all([getSellerProduct(seller.id, id), listCategoriesForForm()]);
  if (!product) notFound();

  return (
    <>
      <SellerHeader
        title={product.title}
        description={`SKU ${product.sku}`}
        action={
          product.active ? (
            <Link href={`/catalog/${product.slug}`} className="text-sm font-semibold text-brand-700 hover:underline dark:text-brand-400">
              View in catalog ↗
            </Link>
          ) : (
            <span className="text-sm font-semibold text-muted">Hidden from buyers</span>
          )
        }
      />
      {one(sp.saved) && (
        <Alert tone="success" className="mb-4">
          Saved.{product.active ? " It's live in the catalog." : ""}
        </Alert>
      )}
      <div className={card}>
        {/* Keyed by updatedAt so the form (and photo list) reloads fresh after each save. */}
        <ProductForm key={product.updatedAt} seller action={saveSellerProductAction} product={product} categories={categories} maxImages={MAX_PRODUCT_IMAGES} />
      </div>
    </>
  );
}

export default function EditSellerProductPage({ params, searchParams }) {
  return (
    <>
      <Link href="/seller/products" className="text-sm font-semibold text-brand-700 hover:underline dark:text-brand-400">
        ← My products
      </Link>
      <div className="mt-3">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface-2" />}>
          <EditProduct params={params} searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}
