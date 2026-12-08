import Link from "next/link";
import ProductImage from "./ProductImage";
import Button from "@/components/ui/Button";

/**
 * Everything a non-member sees of the catalog. The server only sends a
 * teaser (title, category, one photo: see `shapeProduct` in lib/catalog.js),
 * so these components have nothing else to show even if someone edits the DOM.
 */

export function LockGlyph({ className = "h-4 w-4" }) {
  return (
    <svg viewBox="0 0 20 20" className={className} fill="currentColor" aria-hidden="true">
      <path fillRule="evenodd" d="M10 2a4 4 0 0 0-4 4v2H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-1V6a4 4 0 0 0-4-4Zm2 6V6a2 2 0 1 0-4 0v2h4Z" clipRule="evenodd" />
    </svg>
  );
}

/**
 * What to say and where to send someone, by membership state.
 * @param {import("@/lib/membership").MemberAccess} access
 * @param {string} [next] where a guest should land after logging in
 */
export function unlockCopy(access, next = "/dashboard/catalog") {
  switch (access.state) {
    case "PENDING":
      return {
        title: "Your plan is almost active",
        body: "We're checking your payment. The full inventory, prices and ordering open the moment it's approved.",
        primary: { href: "/dashboard/membership", label: "View payment status" },
      };
    case "EXPIRED":
      return {
        title: "Your membership has ended",
        body: "Renew to open the inventory again. Your orders and saved products are still here.",
        primary: { href: "/dashboard/membership", label: "Renew membership" },
      };
    case "NONE":
      return {
        title: "Pick a plan to open the inventory",
        body: "Product details, wholesale prices, profit estimates, listing photos and ordering unlock as soon as your plan is active.",
        primary: { href: "/dashboard/membership", label: "Choose a plan" },
      };
    default:
      return {
        title: "The inventory opens with membership",
        body: "Create an account and pick a plan to see every product with its details, wholesale price and profit estimate.",
        primary: { href: "/signup", label: "Create account" },
        secondary: { href: `/login?next=${encodeURIComponent(next)}`, label: "I'm a member, log in" },
      };
  }
}

/**
 * Teaser tile: photo, category and title with a lock. Not a link to the
 * product: the whole tile points at the unlock step.
 * @param {{ product: Object, href: string, priority?: boolean, compact?: boolean }} props
 */
export function LockedProductCard({ product, href, priority = false, compact = false }) {
  return (
    <Link
      href={href}
      className={`group flex flex-col overflow-hidden border border-line bg-surface transition hover:shadow-md ${compact ? "rounded-xl" : "rounded-[var(--radius-card)] shadow-sm"}`}
    >
      <span className="relative block">
        <ProductImage src={product.images?.[0]} alt="" priority={priority} className="transition duration-300 group-hover:scale-[1.02]" />
        <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-[#14213d]/80 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">
          <LockGlyph className="h-3 w-3" />
          Members only
        </span>
      </span>
      <span className="flex flex-1 flex-col gap-1 p-3.5">
        {product.category?.name && <span className="text-[11px] font-medium uppercase tracking-wide text-muted">{product.category.name}</span>}
        <span className="line-clamp-2 text-sm font-semibold leading-snug text-ink">{product.title}</span>
        <span className="mt-auto inline-flex items-center gap-1.5 pt-2 text-xs font-medium text-brand-700 dark:text-brand-400">
          <LockGlyph className="h-3.5 w-3.5" />
          Price hidden
        </span>
      </span>
    </Link>
  );
}

/**
 * Unlock prompt card.
 * @param {{ access: Object, total?: number, next?: string, app?: boolean }} props
 */
export function UnlockPanel({ access, total, next, app = false }) {
  const c = unlockCopy(access, next);
  return (
    <div className={`relative overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-sm sm:p-8 ${app ? "" : "text-center"}`}>
      <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-brand-500/10 blur-3xl" />
      <div className={`relative ${app ? "" : "mx-auto max-w-xl"}`}>
        <span className={`inline-flex h-11 w-11 items-center justify-center rounded-xl bg-ink text-page ${app ? "" : "mx-auto"}`}>
          <LockGlyph className="h-5 w-5" />
        </span>
        <h2 className={`mt-4 text-balance font-semibold tracking-tight ${app ? "text-lg" : "text-2xl"}`}>{c.title}</h2>
        <p className="mt-2 text-pretty text-sm text-muted sm:text-base">{c.body}</p>
        {total > 0 && (
          <p className="mt-3 text-sm font-medium">
            {total} {total === 1 ? "product is" : "products are"} ready to list today.
          </p>
        )}
        <div className={`mt-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap ${app ? "" : "sm:justify-center"}`}>
          <Button href={c.primary.href} variant="accent" size={app ? "md" : "lg"} className="whitespace-nowrap">
            {c.primary.label}
          </Button>
          {c.secondary && (
            <Button href={c.secondary.href} variant="outline" size={app ? "md" : "lg"} className="whitespace-nowrap">
              {c.secondary.label}
            </Button>
          )}
          {!access.user && (
            <Button href="/pricing" variant="ghost" size={app ? "md" : "lg"} className="whitespace-nowrap">
              See plans
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Locked catalog page body: unlock panel + teaser grid.
 * @param {{ products: Object[], total: number, access: Object, app?: boolean }} props
 */
export default function LockedCatalog({ products, total, access, app = false }) {
  const href = unlockCopy(access).primary.href;
  return (
    <>
      <UnlockPanel access={access} total={total} app={app} next={app ? "/dashboard/catalog" : "/catalog"} />
      {products.length > 0 && (
        <>
          <p className="mt-8 text-sm text-muted">A few of the products waiting for you:</p>
          <div className={`mt-4 grid grid-cols-2 gap-4 ${app ? "sm:grid-cols-3 xl:grid-cols-4" : "sm:gap-5 md:grid-cols-3 lg:grid-cols-4"}`}>
            {products.map((p, i) => (
              <LockedProductCard key={p._id} product={p} href={href} priority={i < 4} compact={app} />
            ))}
          </div>
        </>
      )}
    </>
  );
}

/**
 * Locked product page: one photo and the title, then the unlock prompt.
 * @param {{ product: Object, access: Object, app?: boolean, backHref: string }} props
 */
export function LockedProduct({ product, access, app = false, backHref }) {
  return (
    <>
      <nav aria-label="Breadcrumb" className="mb-6 text-sm text-muted">
        <Link href={backHref} className="hover:text-ink hover:underline">
          Inventory
        </Link>
        {product.category?.name && <> / {product.category.name}</>}
      </nav>
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-2">
        <div className="relative overflow-hidden rounded-[var(--radius-card)] border border-line">
          <ProductImage src={product.images?.[0]} alt={product.title} priority sizes="(min-width: 1024px) 50vw, 100vw" />
          <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-[#14213d]/80 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur">
            <LockGlyph className="h-3.5 w-3.5" />
            Members only
          </span>
        </div>
        <div>
          {product.category?.name && <p className="text-sm font-medium text-brand-700 dark:text-brand-400">{product.category.name}</p>}
          <h1 className={`mt-1 text-balance tracking-tight ${app ? "text-2xl font-semibold" : "font-display text-3xl font-normal sm:text-4xl"}`}>{product.title}</h1>
          <ul className="mt-5 space-y-2 text-sm text-muted">
            {["Full description and sizes", "Wholesale price and profit estimate", "Listing photos and ready-to-paste text", "Order it for your customer"].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <LockGlyph className="h-3.5 w-3.5 text-muted" />
                {t}
              </li>
            ))}
          </ul>
          <div className="mt-6">
            <UnlockPanel access={access} app next={app ? `/dashboard/catalog/${product.slug}` : `/catalog/${product.slug}`} />
          </div>
        </div>
      </div>
    </>
  );
}
