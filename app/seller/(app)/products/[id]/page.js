import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import ProductForm from "@/app/admin/products/ProductForm";
import { saveSellerProductAction } from "../../actions";
import Alert from "@/components/ui/Alert";
import { requireSeller } from "@/lib/auth/dal";
import { getShippingFees } from "@/lib/settings";
import { getShopShipping } from "@/lib/shipping-rules";
import { getSellerProduct, listCategoriesForForm } from "@/lib/seller";
import { MAX_PRODUCT_IMAGES } from "@/lib/admin/products";
import { ProductStateBadge, SellerHeader, card } from "../../ui";

export const metadata = { title: "Edit product" };

const one = (v) => (Array.isArray(v) ? v[0] : v);

async function EditProduct({ params, searchParams }) {
  const seller = await requireSeller("/seller/products");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const [product, categories, fees, shop] = await Promise.all([getSellerProduct(seller.id, id), listCategoriesForForm(), getShippingFees(), getShopShipping(seller.id)]);
  if (!product) notFound();

  return (
    <>
      <SellerHeader
        title={product.title}
        description={`SKU ${product.sku}`}
        action={
          <span className="flex items-center gap-3">
            <ProductStateBadge product={product} />
            {product.active && product.reviewStatus !== "PENDING" && product.reviewStatus !== "REJECTED" && (
              <Link href={`/catalog/${product.slug}`} className="text-sm font-semibold text-brand-700 hover:underline dark:text-brand-400">
                View in inventory ↗
              </Link>
            )}
          </span>
        }
      />
      {product.reviewStatus === "PENDING" && (
        <Alert tone="info" className="mb-4">
          Flip Baz is reviewing this product, usually within a working day. It shows to buyers once approved. Changing the title, price, photos or
          description sends it for review again.
        </Alert>
      )}
      {product.reviewStatus === "REJECTED" && (
        <Alert tone="error" className="mb-4">
          <strong>Needs changes:</strong> {product.reviewNote || "See the note from Flip Baz."} Edit the product below and save; it goes back for review.
        </Alert>
      )}
      {one(sp.saved) && (
        <Alert tone="success" className="mb-4">
          Saved.{product.reviewStatus === "PENDING" ? " Sent to Flip Baz for review." : product.active ? " It's live in the inventory." : ""}
        </Alert>
      )}
      <div className={card}>
        {/* Keyed by updatedAt so the form (and photo list) reloads fresh after each save. */}
        <ProductForm key={product.updatedAt} seller action={saveSellerProductAction} product={product} categories={categories} fees={fees} shop={shop} maxImages={MAX_PRODUCT_IMAGES} />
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
