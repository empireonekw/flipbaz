import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import ProductCard from "@/components/catalog/ProductCard";
import { LockGlyph, LockedProductCard, unlockCopy } from "@/components/catalog/LockedCatalog";
import { buttonClass } from "@/components/ui/Button";
import PlanCards from "./PlanCards";
import { getActivePlans, getPreviewProducts } from "@/lib/catalog";
import { getCurrentUser } from "@/lib/auth/dal";
import { getMemberAccess } from "@/lib/membership";
import { logError } from "@/lib/security/log";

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

/** Product grid: full cards for members, locked teaser tiles for everyone else. */
export async function CatalogPreview({ limit = 8 }) {
  let products;
  let access;
  try {
    access = await getMemberAccess();
    products = await getPreviewProducts({ isMember: access.isMember }, limit);
  } catch (err) {
    unstable_rethrow(err);
    logError("catalogpreview", err);
    return <Unavailable what="the catalog" />;
  }
  if (!products.length) {
    return (
      <p className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-muted">
        New products are being added to the catalog. Check back soon.
      </p>
    );
  }
  return (
    <>
      <div className="grid grid-cols-2 gap-4 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
        {products.map((p, i) =>
          access.isMember ? (
            <ProductCard key={p._id} product={p} isMember state={access.state} priority={i < 2} />
          ) : (
            <LockedProductCard key={p._id} product={p} href={unlockCopy(access).primary.href} priority={i < 2} />
          )
        )}
      </div>
      <div className="mt-10 text-center">
        {access.isMember ? (
          <Link href="/catalog" className="font-semibold text-brand-700 underline-offset-4 hover:underline dark:text-brand-400">
            Browse the full catalog →
          </Link>
        ) : (
          <Link href={unlockCopy(access).primary.href} className={buttonClass({ variant: "accent", size: "lg" })}>
            <LockGlyph className="h-4 w-4" />
            {access.state === "GUEST" ? "Create account to unlock the catalog" : unlockCopy(access).primary.label}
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
  return <PlanCards plans={plans} signedIn={Boolean(user)} />;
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
