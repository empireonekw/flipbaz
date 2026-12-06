/**
 * FAQ accordion built on <details>/<summary>: keyboard and screen-reader
 * friendly with no client JavaScript.
 * @param {{ items: {q: string, a: string}[], className?: string }} props
 */
export default function FaqList({ items, className = "" }) {
  return (
    <div className={`mx-auto max-w-3xl space-y-3 ${className}`}>
      {items.map((item) => (
        <details key={item.q} className="reveal group rounded-[var(--radius-card)] border border-line bg-surface transition-colors open:border-ink/20">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-[var(--radius-card)] px-5 py-4 text-left font-semibold text-ink sm:px-6 sm:py-5 [&::-webkit-details-marker]:hidden">
            {item.q}
            <span aria-hidden="true" className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line transition-[transform,background-color,color] duration-300 group-open:rotate-45 group-open:bg-ink group-open:text-page">
              <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" d="M10 4v12M4 10h12" />
              </svg>
            </span>
          </summary>
          <p className="px-5 pb-5 text-pretty leading-relaxed text-muted sm:px-6 sm:pb-6">{item.a}</p>
        </details>
      ))}
    </div>
  );
}
