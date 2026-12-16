import Link from "next/link";
import Image from "next/image";
import { unstable_rethrow } from "next/navigation";
import ProductCard from "@/components/catalog/ProductCard";
import { LockGlyph, unlockCopy } from "@/components/catalog/LockedCatalog";
import { buttonClass } from "@/components/ui/Button";
import PlanCards from "./PlanCards";
import { getActivePlans, getPreviewProducts } from "@/lib/catalog";
import { getCurrentUser } from "@/lib/auth/dal";
import { getMemberAccess } from "@/lib/membership";
import { logError } from "@/lib/security/log";
import JsonLd, { membershipLd } from "@/components/seo/JsonLd";

/**
 * Database-backed sections. They render at request time behind <Suspense>,
 * and degrade to a friendly message if the database is unreachable so one
 * failing query never takes down a marketing page.
 */

function Unavailable({ what }) {
  return (
    <p className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-muted">
      We couldn&apos;t load {what} right now. Please refresh in a moment.
    </p>
  );
}

/**
 * Landing-page teaser tile for non-members: a tall full-bleed photo with the
 * title over a dark fade, a blurred "price", and an "Unlock price" pill that
 * slides up on hover. Every other card sits a little lower for a staggered row.
 * Uses only teaser fields (title, category, one photo) from lib/catalog.js.
 * @param {{ product: Object, href: string, index: number, priority?: boolean }} props
 */
function ShowcaseCard({ product, href, index, priority = false }) {
  const src = product.images?.[0];
  return (
    <Link
      href={href}
      className={`reveal group relative block aspect-[3/4] overflow-hidden rounded-[1.75rem] bg-surface-2 transition-transform duration-500 hover:-translate-y-2 hover:-rotate-1 ${
        index % 2 ? "lg:translate-y-10" : ""
      }`}
    >
      {src && (
        <Image
          src={src}
          alt=""
          fill
          sizes="(min-width: 1024px) 25vw, 50vw"
          loading={priority ? "eager" : undefined}
          className="object-cover transition duration-700 group-hover:scale-110"
        />
      )}
      <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#14213d]/90 via-[#14213d]/15 to-transparent" />
      <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#14213d]/75 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">
        <LockGlyph className="h-3 w-3" />
        Members only
      </span>
      <span aria-hidden="true" className="absolute right-3 top-3 font-mono text-xs text-white/80">
        0{index + 1}
      </span>
      <span className="absolute inset-x-0 bottom-0 p-4 text-white sm:p-5">
        {product.category?.name && <span className="block truncate font-mono text-[10px] uppercase tracking-[0.16em] text-brand-300">{product.category.name}</span>}
        {/* No `block` here: it would cancel line-clamp's display and let long titles run up the card. */}
        <span className="mt-1 line-clamp-3 font-display text-[15px] leading-snug sm:line-clamp-2 sm:text-xl sm:leading-tight">{product.title}</span>
        <span className="mt-3 flex items-center justify-between gap-2">
          <span aria-hidden="true" className="select-none text-sm font-semibold tracking-wider text-white/80 blur-[5px] max-sm:hidden">
            Rs 8,450
          </span>
          <span className="sr-only">Price hidden for non-members.</span>
          <span className="inline-flex translate-y-2 items-center gap-1 whitespace-nowrap rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#14213d] opacity-0 transition duration-300 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100 max-lg:translate-y-0 max-lg:opacity-100">
            Unlock price
            <span aria-hidden="true">→</span>
          </span>
        </span>
      </span>
    </Link>
  );
}

/** Product grid: full cards for members, showcase teaser tiles for everyone else. */
export async function CatalogPreview({ limit = 8 }) {
  let products;
  let access;
  try {
    access = await getMemberAccess();
    products = await getPreviewProducts({ isMember: access.isMember }, limit);
  } catch (err) {
    unstable_rethrow(err);
    logError("catalogpreview", err);
    return <Unavailable what="the inventory" />;
  }
  if (!products.length) {
    return (
      <p className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-muted">
        New products are being added to the inventory. Check back soon.
      </p>
    );
  }
  return (
    <>
      <div className={`grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4 ${access.isMember ? "md:grid-cols-3" : "lg:pb-10"}`}>
        {products.map((p, i) =>
          access.isMember ? (
            <ProductCard key={p._id} product={p} isMember state={access.state} priority={i < 2} />
          ) : (
            <ShowcaseCard key={p._id} product={p} href={unlockCopy(access).primary.href} index={i} priority={i < 2} />
          )
        )}
      </div>
      <div className="mt-12 text-center">
        {access.isMember ? (
          <Link href="/catalog" className="font-semibold text-brand-700 underline-offset-4 hover:underline dark:text-brand-400">
            Browse the full inventory →
          </Link>
        ) : (
          <Link href={unlockCopy(access).primary.href} className={buttonClass({ variant: "accent", size: "lg" })}>
            <LockGlyph className="h-4 w-4" />
            {access.state === "GUEST" ? "Create account to unlock the inventory" : unlockCopy(access).primary.label}
          </Link>
        )}
      </div>
    </>
  );
}

/** Live membership plans from the database. */
export async function PricingPlans() {
  let plans;
  let user;
  try {
    [plans, user] = await Promise.all([getActivePlans(), getCurrentUser()]);
  } catch (err) {
    unstable_rethrow(err);
    logError("pricingplans", err);
    return <Unavailable what="our plans" />;
  }
  return (
    <>
      <JsonLd data={membershipLd(plans)} />
      <PlanCards plans={plans} signedIn={Boolean(user)} />
    </>
  );
}

/** Skeleton grid used as a Suspense fallback. */
export function GridSkeleton({ count = 8, tall = false }) {
  return (
    <div className={`grid gap-4 sm:gap-5 ${tall ? "sm:grid-cols-2 lg:grid-cols-4" : "grid-cols-2 md:grid-cols-3 lg:grid-cols-4"}`} aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className={`animate-pulse rounded-[var(--radius-card)] bg-surface-2 ${tall ? "h-96" : "aspect-[3/4]"}`} />
      ))}
    </div>
  );
}
