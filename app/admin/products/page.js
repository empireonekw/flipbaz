import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import Form from "next/form";
import { AdminHeader, EmptyState, FilterTabs, Pagination, one, withQuery } from "@/components/admin/AdminUI";
import InlineAction from "@/components/admin/InlineAction";
import Alert from "@/components/ui/Alert";
import { buttonClass } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/Field";
import { requireAdmin } from "@/lib/auth/dal";
import { getSellerName, listProducts } from "@/lib/admin/products";
import { listCategoriesWithCounts } from "@/lib/admin/categories";
import { formatPKR } from "@/lib/format";
import { deleteProductAction, toggleProductAction } from "./actions";

export const metadata = { title: "Products · Admin" };

/** Sellers' products buyers can't see yet, even when switched on. */
const REVIEW = { PENDING: "Waiting for your review", REJECTED: "Rejected" };

async function ProductsTable({ searchParams }) {
  await requireAdmin();
  const sp = await searchParams;
  const q = one(sp.q) ?? "";
  const category = one(sp.category) ?? "";
  const status = ["active", "inactive"].includes(one(sp.status)) ? one(sp.status) : undefined;
  // "" = Flip Baz's own, "sellers" = every seller's, or one seller's id.
  const wanted = one(sp.seller) ?? "";
  const seller = wanted === "sellers" || /^[a-f0-9]{24}$/i.test(wanted) ? wanted : "";
  const [{ items, page, pages, total, counts }, categories, shop] = await Promise.all([
    listProducts({ q, category, status, seller: seller || "flipbaz", page: one(sp.page) }),
    listCategoriesWithCounts(),
    seller && seller !== "sellers" ? getSellerName(seller) : null,
  ]);
  const hrefFor = (params) => withQuery("/admin/products", { seller, q, category, status, ...params });

  return (
    <>
      {one(sp.deleted) && (
        <Alert tone="success" className="mb-4">
          Product deleted.
        </Alert>
      )}
      <nav aria-label="Whose products" className="mb-5 grid grid-cols-2 gap-1 rounded-2xl border border-line bg-surface-2/60 p-1 sm:inline-grid">
        {[
          { key: "", label: "Our products", n: counts.flipbaz },
          { key: "sellers", label: "Sellers' products", n: counts.sellers },
        ].map((t) => {
          const active = Boolean(t.key) === Boolean(seller);
          return (
            <Link
              key={t.label}
              href={hrefFor({ seller: t.key })}
              aria-current={active ? "page" : undefined}
              className={`rounded-xl px-3 py-2.5 text-center text-sm font-semibold sm:px-6 ${active ? "bg-ink text-page" : "text-muted hover:text-ink"}`}
            >
              {t.label} <span className="font-normal opacity-80">({t.n})</span>
            </Link>
          );
        })}
      </nav>
      {seller && seller !== "sellers" && (
        <p className="mb-4 rounded-xl bg-surface-2 px-4 py-2.5 text-sm">
          Only products by <strong className="font-semibold">{shop ?? "this seller"}</strong>.{" "}
          <Link href={hrefFor({ seller: "sellers" })} className="font-semibold underline underline-offset-2">
            Show all sellers
          </Link>
        </p>
      )}
      <Form action="/admin/products" role="search" className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto_auto]">
        {seller && <input type="hidden" name="seller" value={seller} />}
        {status && <input type="hidden" name="status" value={status} />}
        <label htmlFor="ap-q" className="sr-only">
          Search products
        </label>
        <input id="ap-q" name="q" type="search" defaultValue={q} placeholder="Title, SKU or slug" className={inputClass} />
        <label htmlFor="ap-cat" className="sr-only">
          Category
        </label>
        <select id="ap-cat" name="category" defaultValue={category} className={inputClass}>
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c._id} value={c._id}>
              {c.name}
            </option>
          ))}
        </select>
        <button type="submit" className={buttonClass({ variant: "outline" })}>
          Filter
        </button>
      </Form>
      <FilterTabs
        label="Visibility"
        tabs={[
          { href: hrefFor({ status: "" }), label: "All", active: !status },
          { href: hrefFor({ status: "active" }), label: "Visible", active: status === "active" },
          { href: hrefFor({ status: "inactive" }), label: "Hidden", active: status === "inactive" },
        ]}
      />
      <p className="mt-3 text-sm text-muted">
        {total} product{total === 1 ? "" : "s"}
      </p>

      {items.length === 0 ? (
        <div className="mt-3">
          <EmptyState>No products match.</EmptyState>
        </div>
      ) : (
        <div className="mt-3 overflow-x-auto rounded-[var(--radius-card)] border border-line bg-surface">
          <table className="w-full min-w-[56rem] text-left text-sm">
            <thead className="border-b border-line bg-surface-2/60 text-muted">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Product
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Category
                </th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">
                  Cost
                </th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">
                  Suggested
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Visibility
                </th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((p) => (
                <tr key={p._id} className={p.active ? "" : "bg-surface-2/40"}>
                  <td className="px-4 py-3">
                    <Link href={`/admin/products/${p._id}`} className="flex items-center gap-3 hover:underline">
                      <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-surface-2">
                        {p.images?.[0] && <Image src={p.images[0]} alt="" fill sizes="44px" className="object-cover" />}
                      </span>
                      <span>
                        <span className="font-semibold">{p.title}</span>
                        <span className="block text-xs text-muted">
                          {p.sku} · {p.images?.length ?? 0} photos
                          {p.dropProduct ? " · Instagram Dropshipping" : ""}
                        </span>
                        {seller && <span className="block text-xs font-medium text-plum-700 dark:text-plum-300">by {p.seller?.storeName || p.seller?.name || "a removed seller"}</span>}
                      </span>
                    </Link>
                  </td>
                  <td className="px-4 py-3">{p.category?.name ?? "—"}</td>
                  <td className="px-4 py-3 text-right font-semibold">{formatPKR(p.costPrice)}</td>
                  <td className="px-4 py-3 text-right">{formatPKR(p.suggestedRetailPrice)}</td>
                  <td className="px-4 py-3">
                    <span className={`mr-2 text-xs font-semibold ${p.active ? "text-brand-700 dark:text-brand-400" : "text-muted"}`}>
                      {p.active ? "Visible" : "Hidden"}
                    </span>
                    {REVIEW[p.reviewStatus] && (
                      <Link href="/admin/reviews" className="mb-1 block text-xs font-semibold text-accent-600 underline underline-offset-2 dark:text-accent-300">
                        {REVIEW[p.reviewStatus]}
                      </Link>
                    )}
                    <InlineAction action={toggleProductAction} fields={{ id: p._id }} label={p.active ? "Hide" : "Show"} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-start justify-end gap-2">
                      <Link
                        href={`/admin/products/${p._id}`}
                        className="inline-flex h-9 items-center rounded-xl border border-line bg-surface px-3 text-sm font-semibold hover:bg-surface-2"
                      >
                        Edit
                      </Link>
                      <InlineAction
                        action={deleteProductAction}
                        fields={{ id: p._id, from: "list" }}
                        label="Delete"
                        confirm="Delete forever?"
                        variant="danger"
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={page} pages={pages} hrefFor={(n) => hrefFor({ page: n })} />
    </>
  );
}

export default function AdminProductsPage({ searchParams }) {
  return (
    <>
      <AdminHeader
        title="Products"
        description="Our own products and our sellers' products, on separate tabs. Hidden products leave the inventory but stay in past orders."
        action={
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/products/import" className={buttonClass({ variant: "outline" })}>
              Add from sheet
            </Link>
            <Link href="/admin/products/new" className={buttonClass({ variant: "accent" })}>
              + New product
            </Link>
          </div>
        }
      />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-[var(--radius-card)] bg-surface-2" />}>
        <ProductsTable searchParams={searchParams} />
      </Suspense>
    </>
  );
}
