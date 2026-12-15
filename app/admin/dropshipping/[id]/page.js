import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminHeader, adminCard, one } from "@/components/admin/AdminUI";
import InlineAction from "@/components/admin/InlineAction";
import Alert from "@/components/ui/Alert";
import { requireAdmin } from "@/lib/auth/dal";
import { MAX_DROP_IMAGES, getDropProduct } from "@/lib/admin/dropship";
import { deleteDropProductAction } from "../actions";
import DropProductForm from "../DropProductForm";

export const metadata = { title: "Edit product · Instagram Dropshipping" };

async function EditDrop({ params, searchParams }) {
  await requireAdmin();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const product = /^[a-f0-9]{24}$/i.test(id) ? await getDropProduct(id) : null;
  if (!product) notFound();

  return (
    <>
      <AdminHeader title={product.title} description={`Code ${product.code} · ${product.live ? "Live" : "Hidden"}`} />
      {one(sp.saved) && (
        <Alert tone="success" className="mb-4">
          Saved.
        </Alert>
      )}
      {(product.pendingImages.length > 0 || product.failedImages.length > 0) && (
        <Alert tone="warning" className="mb-4">
          {product.pendingImages.length > 0 && <p>{product.pendingImages.length} imported photo link(s) are waiting: press “Fetch photos” on the list.</p>}
          {product.failedImages.length > 0 && (
            <p>
              {product.failedImages.length} photo link(s) couldn&apos;t be downloaded{product.imageError ? `: ${product.imageError}` : "."} You can upload the photo here instead.
            </p>
          )}
        </Alert>
      )}
      <div className={adminCard}>
        <DropProductForm key={product.updatedAt} product={product} maxImages={MAX_DROP_IMAGES} />
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 p-4 dark:border-red-900/60">
        <p className="text-sm text-muted">Deletes the product and its photos.</p>
        <InlineAction action={deleteDropProductAction} fields={{ id: product._id }} label="Delete product" confirm="Delete permanently?" variant="danger" />
      </div>
    </>
  );
}

export default function EditDropPage({ params, searchParams }) {
  return (
    <>
      <Link href="/admin/dropshipping" className="text-sm font-semibold text-plum-700 hover:underline dark:text-plum-300">
        ← Instagram Dropshipping
      </Link>
      <div className="mt-3">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface-2" />}>
          <EditDrop params={params} searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}
