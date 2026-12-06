import Link from "next/link";
import Icon from "./Icon";
import { Eyebrow } from "./Section";
import { buttonClass } from "@/components/ui/Button";
import { audiences, benefits, comparison, marketplaces, steps } from "@/lib/content";
import { siteConfig, whatsappDisplay, whatsappLink } from "@/lib/config";

/**
 * Static marketing blocks reused by the landing page and inner pages.
 * None of these touch the database, so they prerender into the static shell.
 */

/** "Who it's for" cards: numbered, lift on hover, arrow slides on hover. */
export function AudienceGrid() {
  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {audiences.map((a, i) => (
        <li
          key={a.title}
          className="reveal group relative flex flex-col rounded-[var(--radius-card)] border border-line bg-surface p-6 transition-[transform,border-color] duration-300 hover:-translate-y-1 hover:border-ink/20"
        >
          <div className="flex items-start justify-between">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 transition-colors group-hover:bg-brand-600 group-hover:text-white dark:bg-brand-950 dark:text-brand-300 dark:group-hover:bg-brand-500 dark:group-hover:text-[#1c1a16]">
              <Icon name={a.icon} />
            </span>
            <span className="font-mono text-xs text-muted">0{i + 1}</span>
          </div>
          <h3 className="mt-6 text-lg font-semibold tracking-tight">{a.title}</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted">{a.body}</p>
          {a.link && (
            <Link href={a.link.href} className="mt-auto inline-flex items-center gap-1.5 pt-5 text-sm font-semibold text-brand-700 dark:text-brand-400">
              {a.link.label}
              <Icon name="arrow" className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}

/**
 * Numbered 4-step process. `onDark` styles it for a Section with tone="ink":
 * big mono step numbers joined by a dashed line (on wide screens).
 * @param {{ onDark?: boolean }} props
 */
export function StepsList({ onDark = false }) {
  if (onDark) {
    return (
      <ol className="relative grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <span aria-hidden="true" className="absolute left-[12%] right-[12%] top-[3.25rem] hidden border-t border-dashed border-white/20 lg:block" />
        {steps.map((s, i) => (
          <li key={s.title} className="reveal relative rounded-[var(--radius-card)] border border-white/10 bg-[#1c1a16]/80 p-6 backdrop-blur-sm">
            <div className="flex items-center justify-between">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-brand-400 text-[#1c1a16]">
                <Icon name={s.icon} className="h-5 w-5" />
              </span>
              <span className="font-display text-4xl leading-none text-white/15">0{i + 1}</span>
            </div>
            <h3 className="mt-6 text-lg font-semibold">{s.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-white/65">{s.body}</p>
          </li>
        ))}
      </ol>
    );
  }
  return (
    <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {steps.map((s, i) => (
        <li key={s.title} className="reveal relative rounded-[var(--radius-card)] border border-line bg-surface p-6">
          <div className="flex items-center justify-between">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-ink text-page">
              <Icon name={s.icon} className="h-5 w-5" />
            </span>
            <span className="font-display text-4xl leading-none text-ink/10">0{i + 1}</span>
          </div>
          <h3 className="mt-6 text-lg font-semibold">{s.title}</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted">{s.body}</p>
        </li>
      ))}
    </ol>
  );
}

/** One run of marketplace names, each followed by a small dot. */
function MarketplaceRun({ hidden = false }) {
  return (
    <ul aria-hidden={hidden || undefined} className={`flex shrink-0 items-center ${hidden ? "motion-reduce:hidden" : ""}`}>
      {marketplaces.map((m) => (
        <li key={m} className="flex items-center whitespace-nowrap font-display text-lg text-ink/70 sm:text-2xl">
          {m}
          <span aria-hidden="true" className="mx-6 text-sm text-brand-500 sm:mx-10">✦</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * "List on" strip: the marketplace names scroll right to left on a loop
 * (pauses on hover, still under reduced motion). The second copy only exists
 * to make the loop seamless, so screen readers skip it.
 */
export function MarketplaceStrip() {
  return (
    <div className="border-y border-line">
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-5 sm:gap-6 sm:px-6 sm:py-6">
        <p className="shrink-0 rounded-full border border-line px-3 py-1 font-mono text-[11px] uppercase tracking-[0.16em] text-muted">List on</p>
        <div className="marquee marquee-fade min-w-0 flex-1 overflow-hidden motion-reduce:overflow-x-auto motion-reduce:no-scrollbar">
          <div className="marquee-track flex">
            <MarketplaceRun />
            <MarketplaceRun hidden />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Closing call to action band: teal panel on dotted paper, with the round QC stamp. */
export function FinalCta() {
  return (
    <div className="reveal relative overflow-hidden rounded-[2rem] bg-brand-800 px-6 py-16 text-center text-white [--dot:rgb(255_255_255/0.09)] sm:rounded-[2.5rem] sm:px-12 sm:py-20">
      <div aria-hidden="true" className="dot-grid pointer-events-none absolute inset-0" />
      <QcStamp id="qc-stamp-cta" className="absolute -right-6 -top-6 hidden h-32 w-32 text-white/25 sm:block" />
      <div className="relative mx-auto max-w-2xl">
        <h2 className="text-balance font-display text-4xl font-normal leading-[1.05] tracking-tight sm:text-6xl">
          Your next sale doesn&apos;t need a <em className="text-brand-200">warehouse.</em>
        </h2>
        <p className="mx-auto mt-5 max-w-lg text-pretty text-white/75 sm:text-lg">
          Open an account today, pick a plan when you&apos;re ready, and start listing products your buyers want.
        </p>
        <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href="/signup" className={buttonClass({ variant: "light", size: "lg" })}>
            Create your account
            <Icon name="arrow" className="h-5 w-5" />
          </Link>
          <Link href="/pricing" className={buttonClass({ variant: "outlineLight", size: "lg" })}>
            Compare plans
          </Link>
        </div>
      </div>
    </div>
  );
}

/**
 * Round rubber-stamp badge ("Quality checked · Shipped worldwide") that turns
 * slowly. Decorative only. Colour follows currentColor.
 * @param {{ className?: string, id?: string }} props  id: unique per page (the SVG path needs one)
 */
export function QcStamp({ className = "", id = "qc-stamp" }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      <defs>
        <path id={`${id}-ring`} d="M60 60m-44 0a44 44 0 1 1 88 0a44 44 0 1 1-88 0" />
      </defs>
      <g className="spin-slow origin-center [transform-box:fill-box]">
        <text fill="currentColor" style={{ fontSize: 11, letterSpacing: 3.2, fontFamily: "var(--font-mono)" }}>
          <textPath href={`#${id}-ring`}>QUALITY CHECKED ✦ SHIPPED WORLDWIDE ✦</textPath>
        </text>
      </g>
      <circle cx="60" cy="60" r="56" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="60" cy="60" r="31" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 4" />
      <path d="m48 61 8 8 16-17" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const benefitIcons = ["box", "tag", "image", "shield", "truck", "chat", "chart", "star"];

/** Member benefits: a hairline grid of eight tiles (minimal, editorial). */
export function BenefitsGrid() {
  return (
    <ul className="reveal grid grid-cols-1 gap-px overflow-hidden rounded-[var(--radius-card)] border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
      {benefits.map((b, i) => (
        <li key={b.title} className="group bg-surface p-6 transition-colors hover:bg-page sm:p-7">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line text-brand-700 transition-colors group-hover:border-brand-500 group-hover:bg-brand-50 dark:text-brand-400 dark:group-hover:bg-brand-950">
            <Icon name={benefitIcons[i % benefitIcons.length]} className="h-5 w-5" />
          </span>
          <h3 className="mt-5 font-semibold tracking-tight">{b.title}</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">{b.body}</p>
        </li>
      ))}
    </ul>
  );
}

/** "On your own vs. with Flip Baz" table; scrolls sideways on narrow phones. */
export function ComparisonTable() {
  return (
    <div className="reveal overflow-x-auto rounded-[var(--radius-card)] border border-line bg-surface">
      <table className="w-full min-w-[34rem] text-left text-sm">
        <caption className="sr-only">Selling on your own compared with selling through Flip Baz</caption>
        <thead>
          <tr className="border-b border-line">
            <th scope="col" className="px-5 py-4 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-muted">
              What it takes
            </th>
            <th scope="col" className="px-5 py-4 font-semibold">
              Doing it yourself
            </th>
            <th scope="col" className="bg-brand-50 px-5 py-4 font-semibold text-brand-800 dark:bg-brand-950/60 dark:text-brand-300">
              With Flip Baz
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {comparison.map((row) => (
            <tr key={row.label}>
              <th scope="row" className="px-5 py-4 font-medium">
                {row.label}
              </th>
              <td className="px-5 py-4 text-muted">
                <span className="inline-flex items-start gap-2">
                  <Icon name="cross" className="mt-0.5 h-4 w-4 shrink-0 text-red-500/80" />
                  {row.diy}
                </span>
              </td>
              <td className="bg-brand-50/60 px-5 py-4 font-medium dark:bg-brand-950/30">
                <span className="inline-flex items-start gap-2">
                  <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-brand-600 dark:text-brand-400" />
                  {row.flipbaz}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Contact strip with WhatsApp + contact form link. */
export function ContactBlock() {
  return (
    <div className="reveal relative overflow-hidden rounded-[2rem] bg-[#1c1a16] px-6 py-12 text-white [--dot:rgb(255_255_255/0.07)] sm:rounded-[2.5rem] sm:px-12 sm:py-14">
      <div aria-hidden="true" className="dot-grid pointer-events-none absolute inset-0" />
      <div className="relative grid grid-cols-1 items-center gap-8 md:grid-cols-[1.5fr_1fr]">
        <div>
          <Eyebrow onDark>Talk to us</Eyebrow>
          <h2 className="mt-4 text-balance font-display text-3xl font-normal tracking-tight sm:text-5xl">
            Real people behind <em className="text-brand-300">every order</em>
          </h2>
          <p className="mt-3 max-w-xl text-white/70">
            Not sure which products suit your buyers, or how shipping abroad works? Message our team. We
            answer before you join and stay with you after.
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row md:flex-col">
          <a
            href={whatsappLink("Hi Flip Baz! I'd like to know more about membership.")}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClass({ variant: "light", size: "lg", className: "w-full" })}
          >
            <Icon name="whatsapp" className="h-5 w-5" />
            WhatsApp {whatsappDisplay()}
          </a>
          <Link href="/contact" className={buttonClass({ variant: "outlineLight", size: "lg", className: "w-full" })}>
            Send us a message
          </Link>
        </div>
      </div>
      <p className="relative mt-6 text-sm text-white/60">Office in {siteConfig.city} · Shipping worldwide</p>
    </div>
  );
}
