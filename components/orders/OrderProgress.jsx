/** The five steps a paid order goes through, as the buyer and seller see them. */
const STEPS = [
  { status: "CONFIRMED", label: "Placed" },
  { status: "IN_PRODUCTION", label: "In production" },
  { status: "QC_PASSED", label: "Quality check" },
  { status: "SHIPPED", label: "Shipped" },
  { status: "DELIVERED", label: "Delivered" },
];

/**
 * Order progress: Placed → In production → Quality check → Shipped →
 * Delivered. Five equal columns (dot, then its name underneath) joined by a
 * line, so all five fit on a phone without scrolling sideways. An order counts
 * as placed once its payment is approved, so before that (and for cancelled
 * orders) nothing is filled in.
 *
 * @param {{ status: string, className?: string }} props
 */
export default function OrderProgress({ status, className = "" }) {
  const current = STEPS.findIndex((s) => s.status === status);
  return (
    <div className={className}>
      <ol className="grid grid-cols-5" aria-label="Order progress">
        {STEPS.map((s, i) => {
          const done = current >= 0 && i <= current;
          const now = i === current;
          return (
            <li key={s.status} className="relative flex min-w-0 flex-col items-center text-center" aria-current={now ? "step" : undefined}>
              {/* Line to the next step, from this dot's centre to the next one's. */}
              {i < STEPS.length - 1 && (
                <span aria-hidden="true" className={`absolute left-1/2 top-[5px] h-0.5 w-full ${current > i ? "bg-ink" : "bg-line"}`} />
              )}
              <span
                aria-hidden="true"
                className={`relative h-3 w-3 shrink-0 rounded-full ${done ? "bg-ink" : "border-2 border-line bg-surface"} ${now ? "ring-4 ring-ink/15" : ""}`}
              />
              <span className={`mt-2 text-[11px] leading-tight min-[400px]:text-xs sm:text-sm ${now ? "font-semibold text-ink" : done ? "text-ink" : "text-muted"}`}>
                {s.label}
                {now && <span className="sr-only"> (current step)</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
