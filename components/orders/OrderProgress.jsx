/** The five steps a paid order goes through, as the buyer and seller see them. */
const STEPS = [
  { status: "CONFIRMED", label: "Placed" },
  { status: "IN_PRODUCTION", label: "In production" },
  { status: "QC_PASSED", label: "Quality check" },
  { status: "SHIPPED", label: "Shipped" },
  { status: "DELIVERED", label: "Delivered" },
];

/**
 * Horizontal order progress: Placed → In production → Quality check →
 * Shipped → Delivered. An order counts as placed once its payment is approved,
 * so before that (and for cancelled orders) nothing is filled in.
 *
 * @param {{ status: string, className?: string }} props
 */
export default function OrderProgress({ status, className = "" }) {
  const current = STEPS.findIndex((s) => s.status === status);
  return (
    <div className={`overflow-x-auto ${className}`}>
      <ol className="flex min-w-[34rem] items-center" aria-label="Order progress">
        {STEPS.map((s, i) => {
          const done = current >= 0 && i <= current;
          const now = i === current;
          return (
            <li key={s.status} className={`flex items-center ${i < STEPS.length - 1 ? "flex-1" : ""}`} aria-current={now ? "step" : undefined}>
              <span className="flex shrink-0 items-center gap-2">
                <span
                  aria-hidden="true"
                  className={`h-3 w-3 rounded-full ${done ? "bg-ink" : "border-2 border-line bg-surface"} ${now ? "ring-4 ring-ink/15" : ""}`}
                />
                <span className={`whitespace-nowrap text-sm ${now ? "font-semibold text-ink" : done ? "text-ink" : "text-muted"}`}>
                  {s.label}
                  {now && <span className="sr-only"> (current step)</span>}
                </span>
              </span>
              {i < STEPS.length - 1 && <span aria-hidden="true" className={`mx-3 h-0.5 flex-1 rounded-full ${current > i ? "bg-ink" : "bg-line"}`} />}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
