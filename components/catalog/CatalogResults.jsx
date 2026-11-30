import Link from "next/link";
import ProductCard from "@/components/catalog/ProductCard";
import CatalogFilters from "@/components/catalog/CatalogFilters";
import LockedCatalog from "@/components/catalog/LockedCatalog";
import { countActiveProducts, getPreviewProducts, listCategories, listProducts, SORTS } from "@/lib/catalog";
import { getMemberAccess } from "@/lib/membership";

/** Read one string value from searchParams. */
const one = (v) => (Array.isArray(v) ? v[0] : v) || undefined;

/**
 * Build a catalog URL keeping current filters.
 * @param {string} base  "/catalog" or "/dashboard/catalog"
 * @param {Object} params
 */
function catalogHref(base, params) {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v && v !== "newest" && v !== 1));
  const s = qs.toString();
  return s ? `${base}?${s}` : base;
}

/**
 * The public /catalog grid with filters for members; everyone else gets the
 * locked teaser. Reads the session and the URL, so
 * it renders at request time inside <Suspense>.
 * @param {{ searchParams: Promise<Object>, basePath?: string }} props
 */
export default async function CatalogResults({ searchParams, basePath = "/catalog" }) {
  const sp = await searchParams;
  const current = { q: one(sp.q), category: one(sp.category), sort: one(sp.sort), page: Number(one(sp.page)) || 1 };

  const access = await getMemberAccess();
  if (!access.isMember) {
    // Locked until a plan is active: a teaser only, no search/filter/paging.
    const [teaser, total] = await Promise.all([getPreviewProducts({ isMember: false }, 8), countActiveProducts()]);
    return <LockedCatalog products={teaser} total={total} access={access} />;
  }
  const [categories, result] = await Promise.all([
    listCategories(),
    listProducts(current, { isMember: access.isMember }),
  ]);
  const sorts = Object.entries(SORTS)
    .map(([value, s]) => ({ value, label: s.label }));
  const activeCategory = categories.find((c) => c.slug === current.category);

  return (
    <>
      <CatalogFilters basePath={basePath} categories={categories} sorts={sorts} current={{ ...current, sort: result.sort }} />

      <nav aria-label="Categories" className="mt-5 flex gap-2 overflow-x-auto pb-1">
        {[{ slug: undefined, name: "All" }, ...categories].map((c) => {
          const active = (c.slug ?? "") === (current.category ?? "");
          return (
            <Link
              key={c.slug ?? "all"}
              href={catalogHref(basePath, { ...current, category: c.slug, page: 1 })}
              aria-current={active ? "page" : undefined}
              className={`shrink-0 rounded-lg border px-4 py-1.5 text-sm font-medium ${
                active
                  ? "border-ink bg-ink text-page"
                  : "border-line bg-surface text-muted hover:text-ink"
              }`}
            >
              {c.name}
            </Link>
          );
        })}
      </nav>

      <p className="mt-6 text-sm text-muted" aria-live="polite">
        {result.total} {result.total === 1 ? "product" : "products"}
        {activeCategory ? ` in ${activeCategory.name}` : ""}
        {current.q ? ` matching “${current.q}”` : ""}
      </p>

      {result.items.length ? (
        <div className="mt-4 grid grid-cols-2 gap-4 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
          {result.items.map((p, i) => (
            <ProductCard key={p._id} product={p} isMember state={access.state} priority={i < 4} />
          ))}
        </div>
      ) : (
        <div className="mt-6 rounded-[var(--radius-card)] border border-dashed border-line p-10 text-center">
          <p className="font-semibold">No products found</p>
          <p className="mt-1 text-sm text-muted">Try a different word or category.</p>
          <Link href={basePath} className="mt-4 inline-block font-semibold text-brand-700 underline dark:text-brand-400">
            Clear filters
          </Link>
        </div>
      )}

      {result.pages > 1 && (
        <nav aria-label="Pagination" className="mt-10 flex items-center justify-center gap-2">
          {Array.from({ length: result.pages }, (_, i) => i + 1).map((n) => (
            <Link
              key={n}
              href={catalogHref(basePath, { ...current, sort: result.sort, page: n })}
              aria-current={n === result.page ? "page" : undefined}
              className={`flex h-10 min-w-10 items-center justify-center rounded-xl border px-3 text-sm font-semibold ${
                n === result.page ? "border-ink bg-ink text-page" : "border-line bg-surface hover:bg-surface-2"
              }`}
            >
              {n}
            </Link>
          ))}
        </nav>
      )}
    </>
  );
}
