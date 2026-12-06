/**
 * Small mono "label" chip above section headings (retro tag look).
 * @param {{ children: React.ReactNode, onDark?: boolean, className?: string }} props
 */
export function Eyebrow({ children, onDark = false, className = "" }) {
  return (
    <p
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.16em] ${
        onDark ? "border-white/15 bg-white/5 text-brand-300" : "border-line bg-surface text-brand-700 dark:text-brand-400"
      } ${className}`}
    >
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${onDark ? "bg-brand-300" : "bg-brand-500"}`} />
      {children}
    </p>
  );
}

/**
 * Page section with consistent spacing and an optional heading block.
 * Use titleAs="h1" for the first section of a page that has no other h1.
 * tone "ink" is the always-dark band (white text), drawn as a big rounded
 * panel inset from the screen edges; "tint" is a soft paper-grey band.
 * compact = less vertical space and a smaller heading.
 * @param {{ id?: string, eyebrow?: string, title?: string, titleAs?: "h1"|"h2", intro?: string, className?: string, tone?: "plain"|"tint"|"ink", compact?: boolean, children: React.ReactNode }} props
 */
export default function Section({ id, eyebrow, title, titleAs = "h2", intro, className = "", tone = "plain", compact = false, children }) {
  const headingId = id ? `${id}-heading` : undefined;
  const Heading = titleAs;
  const ink = tone === "ink";
  const toneClass = ink
    ? "relative mx-2 overflow-hidden rounded-[2rem] bg-[#14213d] text-white [--dot:rgb(255_255_255/0.07)] sm:mx-4 sm:rounded-[2.5rem]"
    : tone === "tint"
      ? "bg-surface-2/60"
      : "";
  return (
    <section id={id} aria-labelledby={title ? headingId : undefined} className={`scroll-mt-24 ${toneClass} ${compact ? "py-14 sm:py-16" : "py-16 sm:py-24"} ${className}`}>
      {ink && <div aria-hidden="true" className="dot-grid pointer-events-none absolute inset-0" />}
      <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
        {(eyebrow || title || intro) && (
          <div className={`reveal mx-auto max-w-2xl text-center ${compact ? "mb-9 sm:mb-10" : "mb-10 sm:mb-14"}`}>
            {eyebrow && <Eyebrow onDark={ink}>{eyebrow}</Eyebrow>}
            {title && (
              <Heading id={headingId} className={`mt-4 text-balance font-display font-normal leading-[1.08] tracking-tight ${compact ? "text-3xl sm:text-4xl" : "text-3xl sm:text-5xl"}`}>
                {title}
              </Heading>
            )}
            {intro && <p className={`mx-auto mt-4 max-w-xl text-pretty sm:text-lg ${ink ? "text-white/65" : "text-muted"}`}>{intro}</p>}
          </div>
        )}
        {children}
      </div>
    </section>
  );
}
