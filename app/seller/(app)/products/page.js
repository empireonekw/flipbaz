import { Suspense } from "react";
import Form from "next/form";
import Link from "next/link";
import SellerProductTile from "@/components/seller/SellerProductTile";
import ShellIcon from "@/components/dashboard/shell/icons";
import { buttonClass } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/Field";
import Pager from "@/components/ui/Pager";
import { requireSeller } from "@/lib/auth/dal";
import { listSellerProducts } from "@/lib/seller";
import { toggleSellerProductAction } from "../actions";
import { SellerHeader, card, productState } from "../ui";

export const metadata = { title: "My products" };

const GRID = "grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4";

const TABS = [
  ["all", "All"],
  ["live", "Live"],
  ["hidden", "Hidden"],
  ["review", "In review"],
  ["changes", "Needs changes"],
];

const one = (v) => (Array.isArray(v) ? v[0] : v) ?? "";

async function Products({ searchParams }) {
  const seller = await requireSeller("/seller/products");
  const sp = await searchParams;
  const q = one(sp.q).trim().slice(0, 60);
  const { items, total, page, pages, tab, counts } = await listSellerProducts(seller.id, { tab: one(sp.tab), q, page: one(sp.page) });

  if (counts.all === 0) {
    return (
      <div className={`${card} text-center`}>
        <p className="font-semibold">No products yet</p>
        <p className="mt-1 text-sm text-muted">Add your first product with photos and your price. Flip Baz reviews it, usually within a working day, then buyers can order it.</p>
        <Link href="/seller/products/new" className={`${buttonClass({ size: "md" })} mt-4`}>
          Add product
        </Link>
      </div>
    );
  }

  /** Link to this list with some of its settings changed. */
  const href = (next) => {
    const s = { tab, q, page: 1, ...next };
    const params = new URLSearchParams();
    if (s.tab !== "all") params.set("tab", s.tab);
    if (s.q) params.set("q", s.q);
    if (s.page > 1) params.set("page", String(s.page));
    return `/seller/products${params.size ? `?${params}` : ""}`;
  };

  return (
    <>
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <nav aria-label="Product status" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:px-1">
          {TABS.filter(([id]) => id === "all" || id === tab || counts[id] > 0).map(([id, label]) => (
            <Link
              key={id}
              href={href({ tab: id })}
              aria-current={id === tab ? "page" : undefined}
              className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors ${
                id === tab ? "border-ink bg-ink text-page" : "border-line bg-surface text-ink hover:border-ink/25"
              }`}
            >
              {label}
              <span className={`tabular-nums ${id === tab ? "text-page/70" : "text-muted"}`}>{counts[id]}</span>
            </Link>
          ))}
        </nav>
        {/* key: a new search or tab shows its own text in the box. */}
        <Form key={`${tab}:${q}`} action="/seller/products" role="search" className="flex gap-2 lg:w-80">
          {tab !== "all" && <input type="hidden" name="tab" value={tab} />}
          <input type="search" name="q" defaultValue={q} aria-label="Search your products" placeholder="Search name or SKU" className={`${inputClass} min-w-0 flex-1`} />
          <button type="submit" className={buttonClass({ variant: "outline", size: "md" })}>
            Search
          </button>
        </Form>
      </div>

      {items.length === 0 ? (
        <div className={`${card} text-center`}>
          <p className="font-semibold">{q ? `Nothing matches “${q}”` : "No products here"}</p>
          <Link href="/seller/products" className={`${buttonClass({ variant: "outline", size: "md" })} mt-4`}>
            Show all products
          </Link>
        </div>
      ) : (
        <>
          {q && (
            <p className="mb-3 text-sm text-muted" aria-live="polite">
              {total} product{total === 1 ? "" : "s"} for “{q}”
            </p>
          )}
          <ul className={GRID}>
            {items.map((p, i) => (
              <li key={p._id} className="min-w-0">
                <SellerProductTile product={p} state={productState(p).label} href={`/seller/products/${p._id}`} toggleAction={toggleSellerProductAction} priority={i < 4} />
              </li>
            ))}
          </ul>
          <Pager page={page} pages={pages} hrefFor={(n) => href({ page: n })} className="mt-8" />
        </>
      )}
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

export default function SellerProductsPage({ searchParams }) {
  return (
    <>
      <SellerHeader
        title="My products"
        description="New products and changes to title, price, photos or description are reviewed by Flip Baz before buyers see them."
        action={
          <Link href="/seller/products/new" className={buttonClass({ size: "md" })}>
            <ShellIcon name="plus" className="h-4 w-4" />
            Add product
          </Link>
        }
      />
      <Suspense fallback={<Loading />}>
        <Products searchParams={searchParams} />
      </Suspense>
    </>
  );
}
