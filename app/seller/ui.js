/** Shared bits for the seller pages. */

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
