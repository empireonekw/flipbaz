import Link from "next/link";
import Image from "next/image";
import PriceLock from "./PriceLock";
import { Money } from "./Money";

/**
 * Catalog tile: a large photo on a white card, the title and the price per
 * unit (what the buyer pays us). The price only renders when the server
 * included it, i.e. for members; everyone else sees a lock.
 *
 * @param {{ product: Object, isMember?: boolean, state?: string, priority?: boolean, href?: string, action?: React.ReactNode }} props
 *   href    where the tile links (defaults to the public product page)
 *   action  optional control pinned to the photo's top-right (e.g. the Save button)
 */
export default function ProductCard({ product, isMember = false, state = "GUEST", priority = false, href, action }) {
  const url = href ?? `/catalog/${product.slug}`;
  const src = product.images?.[0];
  return (
    <article className="group relative flex min-w-0 flex-col">
      <Link href={url} tabIndex={-1} aria-hidden="true" className="relative block overflow-hidden rounded-2xl border border-line bg-white p-3 transition-shadow group-hover:shadow-md dark:bg-surface">
        <span className="relative block aspect-square overflow-hidden rounded-lg bg-[#f6f0e3]">
          {src ? (
            <Image
              src={src}
              alt=""
              fill
              loading={priority ? "eager" : undefined}
              sizes="(min-width: 1280px) 300px, (min-width: 768px) 30vw, 46vw"
              className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <span className="flex h-full items-center justify-center text-sm text-muted">No image</span>
          )}
        </span>
        <span
          aria-hidden="true"
          className="absolute bottom-5 right-5 flex h-9 w-9 items-center justify-center rounded-full bg-white text-ink opacity-0 shadow-md transition-opacity group-hover:opacity-100 dark:bg-surface"
        >
          <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 14 14 6M7.5 6H14v6.5" />
          </svg>
        </span>
      </Link>
      {action && <div className="absolute right-5 top-5">{action}</div>}

      <h3 className="mt-3 line-clamp-2 min-h-[2.75em] text-[15px] leading-snug text-ink [overflow-wrap:anywhere]">
        <Link href={url} className="underline-offset-2 hover:underline">
          {product.title}
        </Link>
      </h3>
      <div className="mt-2">
        {isMember && product.costPrice != null ? (
          <p className="flex flex-wrap items-baseline gap-x-1">
            <span className="whitespace-nowrap text-base font-semibold tabular-nums sm:text-lg">
              <Money pkr={product.costPrice} />
            </span>
            <span className="text-sm text-muted">/ unit</span>
          </p>
        ) : (
          <PriceLock state={state} compact />
        )}
      </div>
    </article>
  );
}
