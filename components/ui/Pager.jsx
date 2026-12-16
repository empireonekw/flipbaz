import Link from "next/link";

/**
 * Page numbers to show: first, last, and a window around the current page,
 * with null for each "…" gap. e.g. (6, 155) → [1, null, 5, 6, 7, null, 155]
 * @param {number} page
 * @param {number} pages
 * @param {number} [around]  pages shown on each side of the current one
 * @returns {(number|null)[]}
 */
export function pageWindow(page, pages, around = 1) {
  const set = new Set([1, pages]);
  for (let n = page - around; n <= page + around; n++) if (n >= 1 && n <= pages) set.add(n);
  const sorted = [...set].sort((a, b) => a - b);
  const out = [];
  sorted.forEach((n, i) => {
    if (i && n - sorted[i - 1] === 2) out.push(n - 1); // fill a single-page gap instead of "…"
    else if (i && n - sorted[i - 1] > 2) out.push(null);
    out.push(n);
  });
  return out;
}

/**
 * Server-rendered pagination (plain links, so every page is crawlable and
 * works without JavaScript): Previous · 1 … 4 5 6 … 155 · Next. Wraps on
 * small screens instead of overflowing.
 * @param {{ page: number, pages: number, hrefFor: (n: number) => string, className?: string }} props
 */
export default function Pager({ page, pages, hrefFor, className = "" }) {
  if (!(pages > 1)) return null;
  const box = "inline-flex h-10 min-w-10 items-center justify-center rounded-xl border px-3 text-sm font-semibold";
  const idle = `${box} border-line bg-surface hover:bg-surface-2`;
  return (
    <nav aria-label="Pagination" className={`flex flex-wrap items-center justify-center gap-2 ${className}`}>
      {page > 1 && (
        <Link href={hrefFor(page - 1)} rel="prev" className={idle}>
          <span aria-hidden="true">←</span>
          <span className="ml-1 hidden sm:inline">Previous</span>
          <span className="sr-only sm:hidden">Previous page</span>
        </Link>
      )}
      {pageWindow(page, pages).map((n, i) =>
        n == null ? (
          <span key={`gap-${i}`} className="px-1 text-muted" aria-hidden="true">
            …
          </span>
        ) : (
          <Link
            key={n}
            href={hrefFor(n)}
            aria-current={n === page ? "page" : undefined}
            aria-label={`Page ${n}`}
            className={n === page ? `${box} border-ink bg-ink text-page` : idle}
          >
            {n}
          </Link>
        )
      )}
      {page < pages && (
        <Link href={hrefFor(page + 1)} rel="next" className={idle}>
          <span className="mr-1 hidden sm:inline">Next</span>
          <span className="sr-only sm:hidden">Next page</span>
          <span aria-hidden="true">→</span>
        </Link>
      )}
    </nav>
  );
}
