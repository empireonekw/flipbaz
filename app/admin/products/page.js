import { Suspense } from "react";
import Link from "next/link";
import Form from "next/form";
import { AdminHeader, EmptyState, FilterTabs, Pagination, one, withQuery } from "@/components/admin/AdminUI";
import ProductSelection, { SelectPage, SelectProduct } from "@/components/admin/products/ProductSelection";
import SellerProductTile from "@/components/seller/SellerProductTile";
import Alert from "@/components/ui/Alert";
import { buttonClass } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/Field";
import { requireAdmin } from "@/lib/auth/dal";
import { getSellerName, listProducts } from "@/lib/admin/products";
import { listCategoriesWithCounts } from "@/lib/admin/categories";
import { productState } from "@/app/seller/(app)/ui";
import { toggleProductAction } from "./actions";

export const metadata = { title: "Products · Admin" };

const GRID = "grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4";

async function ProductList({ searchParams }) {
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
      {items.some((p) => p.reviewStatus === "PENDING") && (
        <p className="mt-4 rounded-xl bg-accent-300/20 px-4 py-2.5 text-sm">
          Products marked <strong className="font-semibold">In review</strong> wait for you.{" "}
          <Link href="/admin/reviews" className="font-semibold underline underline-offset-2">
            Review them
          </Link>
        </p>
      )}
      <div className="mb-3 mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {total} product{total === 1 ? "" : "s"}
        </p>
        {items.length > 0 && <SelectPage items={items.map((p) => ({ id: p._id, title: p.title }))} />}
      </div>

      {items.length === 0 ? (
        <EmptyState>No products match.</EmptyState>
      ) : (
        <ul className={GRID}>
          {items.map((p, i) => (
            <li key={p._id} className="min-w-0">
              <SellerProductTile
                product={p}
                state={productState(p).label}
                href={`/admin/products/${p._id}`}
                by={p.seller ? p.seller.storeName || p.seller.name : undefined}
                toggleAction={toggleProductAction}
                priority={i < 4}
              >
                <SelectProduct id={p._id} title={p.title} />
              </SellerProductTile>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={page} pages={pages} hrefFor={(n) => hrefFor({ page: n })} />
    </>
  );
}

/** Grey cards while the products load. */
function Loading() {
  return (
    <div className={GRID} aria-busy="true" aria-label="Loading">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="h-80 animate-pulse rounded-2xl bg-surface-2 sm:h-[28rem]" />
      ))}
    </div>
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
      <ProductSelection>
        <Suspense fallback={<Loading />}>
          <ProductList searchParams={searchParams} />
        </Suspense>
      </ProductSelection>
    </>
  );
}
