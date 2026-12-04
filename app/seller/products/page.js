import { Suspense } from "react";
import Link from "next/link";
import ShellIcon from "@/components/dashboard/shell/icons";
import InlineAction from "@/components/admin/InlineAction";
import { buttonClass } from "@/components/ui/Button";
import { requireSeller } from "@/lib/auth/dal";
import { listSellerProducts } from "@/lib/seller";
import { formatPKR } from "@/lib/format";
import { toggleSellerProductAction } from "../actions";
import { SellerHeader, card } from "../ui";

export const metadata = { title: "My products" };

async function Products() {
  const seller = await requireSeller("/seller/products");
  const items = await listSellerProducts(seller.id);

  if (items.length === 0) {
    return (
      <div className={`${card} text-center`}>
        <p className="font-semibold">No products yet</p>
        <p className="mt-1 text-sm text-muted">Add your first product with photos and your price. Buyers can order it right away.</p>
        <Link href="/seller/products/new" className={`${buttonClass({ size: "md" })} mt-4`}>
          Add product
        </Link>
      </div>
    );
  }

  return (
    <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
      {items.map((p) => (
        <li key={p._id} className="flex items-center gap-3 p-3 sm:p-4">
          <Link href={`/seller/products/${p._id}`} className="flex min-w-0 flex-1 items-center gap-3 hover:opacity-80">
            {p.images?.[0] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.images[0]} alt="" className="h-14 w-14 shrink-0 rounded-lg border border-line object-cover" />
            ) : (
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-muted">
                <ShellIcon name="image" className="h-5 w-5" />
              </span>
            )}
            <span className="min-w-0">
              <span className="block truncate font-medium">{p.title}</span>
              <span className="block truncate text-xs text-muted">
                {p.category?.name ?? "No category"} · {p.sku} · {formatPKR(p.costPrice)}
              </span>
            </span>
          </Link>
          <span
            className={`hidden rounded-full px-2 py-0.5 text-xs font-semibold sm:inline ${
              p.active ? "bg-brand-50 text-brand-800 dark:bg-brand-950 dark:text-brand-200" : "bg-surface-2 text-muted"
            }`}
          >
            {p.active ? "Live" : "Hidden"}
          </span>
          <InlineAction action={toggleSellerProductAction} fields={{ id: p._id }} label={p.active ? "Hide" : "Show"} />
        </li>
      ))}
    </ul>
  );
}

export default function SellerProductsPage() {
  return (
    <>
      <SellerHeader
        title="My products"
        description="Live products show in the Flip Baz catalog for buyers."
        action={
          <Link href="/seller/products/new" className={buttonClass({ size: "md" })}>
            <ShellIcon name="plus" className="h-4 w-4" />
            Add product
          </Link>
        }
      />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-surface-2" />}>
        <Products />
      </Suspense>
    </>
  );
}
