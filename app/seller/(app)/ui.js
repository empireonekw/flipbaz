/** Shared bits for the seller pages. */

import Link from "next/link";
import Alert from "@/components/ui/Alert";
import { buttonClass } from "@/components/ui/Button";

export const card = "rounded-2xl border border-line bg-surface p-5 shadow-xs";

/**
 * Page title row.
 * @param {{ title: string, description?: string, action?: React.ReactNode }} props
 */
export function SellerHeader({ title, description, action }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-2xl font-normal tracking-tight sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}

/** "Lahore, Pakistan" or just the city for domestic orders. */
export const placeLabel = (o) => (o.country && o.country !== "Pakistan" ? `${o.city}, ${o.country}` : o.city);

/**
 * Where a product stands for buyers: waiting for Flip Baz's review, sent back
 * with changes needed, or (once approved) live / hidden by the seller.
 * @param {{ reviewStatus?: string, active: boolean }} p
 * @returns {{ label: string, tone: string }}
 */
export function productState(p) {
  if (p.reviewStatus === "PENDING") return { label: "In review", tone: "bg-accent-100 text-accent-800 dark:bg-accent-900/40 dark:text-accent-200" };
  if (p.reviewStatus === "REJECTED") return { label: "Needs changes", tone: "bg-red-100 text-red-800 dark:bg-red-950/50 dark:text-red-200" };
  if (!p.active) return { label: "Hidden", tone: "bg-surface-2 text-muted" };
  return { label: "Live", tone: "bg-brand-50 text-brand-800 dark:bg-brand-950 dark:text-brand-200" };
}

/** Status pill for a seller's product. */
export function ProductStateBadge({ product, className = "" }) {
  const s = productState(product);
  return <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${s.tone} ${className}`}>{s.label}</span>;
}

/**
 * Shown to sellers who aren't verified yet: they must verify their identity
 * (ID document + live selfie) before listing products.
 * @param {{ status?: string, className?: string }} props
 */
export function VerifyIdentityNotice({ status, className = "" }) {
  if (!status || status === "APPROVED") return null;
  if (status === "PENDING") {
    return (
      <Alert tone="info" className={className}>
        <strong className="font-semibold">Your ID is being checked.</strong> You can add products as soon as our team approves it, usually within one working day.
      </Alert>
    );
  }
  return (
    <Alert tone={status === "REJECTED" ? "error" : "warning"} className={className}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p>
          <strong className="font-semibold">{status === "REJECTED" ? "Your verification wasn't approved." : "Verify your identity first."}</strong>{" "}
          {status === "REJECTED"
            ? "Please send it again to start listing products."
            : "Before your first listing, add a photo of your CNIC, driving licence or passport and take a live selfie."}
        </p>
        <Link href="/seller/verify" className={buttonClass({ size: "sm" })}>
          {status === "REJECTED" ? "Send again" : "Verify now"}
        </Link>
      </div>
    </Alert>
  );
}
