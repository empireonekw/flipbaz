import Link from "next/link";
import Icon from "./Icon";
import { buttonClass } from "@/components/ui/Button";
import { audiences, benefits, comparison, marketplaces, steps } from "@/lib/content";
import { siteConfig, whatsappDisplay, whatsappLink } from "@/lib/config";

/**
 * Static marketing blocks reused by the landing page and inner pages.
 * None of these touch the database, so they prerender into the static shell.
 */

/** "Who it's for" cards. */
export function AudienceGrid() {
  return (
    <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
      {audiences.map((a) => (
        <li key={a.title} className="flex flex-col rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-sm">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
            <Icon name={a.icon} />
          </span>
          <h3 className="mt-4 font-bold">{a.title}</h3>
          <p className="mt-2 text-sm text-muted">{a.body}</p>
          {a.link && (
            <Link href={a.link.href} className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline dark:text-brand-400">
              {a.link.label}
              <Icon name="arrow" className="h-4 w-4" />
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}

/**
 * Numbered 4-step process. `onDark` styles it for a Section with tone="ink".
 * @param {{ onDark?: boolean }} props
 */
export function StepsList({ onDark = false }) {
  if (onDark) {
    return (
      <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((s, i) => (
          <li key={s.title} className="relative rounded-[var(--radius-card)] border border-white/10 bg-white/[0.04] p-6">
            <div className="flex items-center justify-between">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500/15 text-brand-300">
                <Icon name={s.icon} className="h-5 w-5" />
              </span>
              <span className="font-mono text-xs tracking-widest text-white/40">0{i + 1}</span>
            </div>
            <h3 className="mt-5 text-lg font-semibold">{s.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-white/65">{s.body}</p>
          </li>
        ))}
      </ol>
    );
  }
  return (
    <ol className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
      {steps.map((s, i) => (
        <li key={s.title} className="relative rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-sm">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-ink text-lg font-semibold text-page">
            {i + 1}
          </span>
          <h3 className="mt-4 text-lg font-bold">{s.title}</h3>
          <p className="mt-2 text-sm text-muted">{s.body}</p>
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
        <li key={m} className="flex items-center whitespace-nowrap text-sm font-semibold text-ink/70 sm:text-base">
          {m}
          <span aria-hidden="true" className="mx-6 h-1.5 w-1.5 rounded-full bg-brand-500/60 sm:mx-8" />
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
    <div className="border-y border-line bg-surface/60">
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-4 sm:gap-6 sm:px-6 sm:py-5">
        <p className="shrink-0 text-xs font-semibold uppercase tracking-wider text-muted">List on</p>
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

/** Closing call to action band. */
export function FinalCta() {
  return (
    <div className="relative overflow-hidden rounded-[var(--radius-card)] bg-brand-800 px-6 py-14 text-center text-white sm:px-12">
      <div aria-hidden="true" className="pointer-events-none absolute -left-20 -top-24 h-72 w-72 rounded-full bg-brand-400/30 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 -right-16 h-72 w-72 rounded-full bg-plum-500/30 blur-3xl" />
      <div className="relative mx-auto max-w-2xl">
        <h2 className="text-balance font-display text-3xl font-normal tracking-tight sm:text-5xl">Your next sale doesn&apos;t need a warehouse.</h2>
        <p className="mx-auto mt-4 max-w-lg text-pretty text-white/75">
          Open an account today, pick a plan when you&apos;re ready, and start listing products your buyers want.
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href="/signup" className={buttonClass({ variant: "light", size: "lg" })}>
            Create your account
            <Icon name="arrow" className="h-5 w-5" />
          </Link>
          <Link href="/pricing" className="inline-flex h-12 items-center justify-center rounded-lg border border-white/30 px-6 font-medium text-white hover:bg-white/10">
            Compare plans
          </Link>
        </div>
      </div>
    </div>
  );
}

const benefitIcons = ["box", "tag", "image", "shield", "truck", "chat", "chart", "star"];

/** Member benefits grid. */
export function BenefitsGrid() {
  return (
    <ul className="grid grid-cols-1 gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
      {benefits.map((b, i) => (
        <li key={b.title} className="flex gap-4">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
            <Icon name={benefitIcons[i % benefitIcons.length]} className="h-5 w-5" />
          </span>
          <div>
            <h3 className="font-bold">{b.title}</h3>
            <p className="mt-1 text-sm text-muted">{b.body}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** "On your own vs. with Flip Baz" table; scrolls sideways on narrow phones. */
export function ComparisonTable() {
  return (
    <div className="overflow-x-auto rounded-[var(--radius-card)] border border-line bg-surface shadow-sm">
      <table className="w-full min-w-[34rem] text-left text-sm">
        <caption className="sr-only">Selling on your own compared with selling through Flip Baz</caption>
        <thead>
          <tr className="border-b border-line bg-surface-2/60">
            <th scope="col" className="px-5 py-4 font-semibold text-muted">
              What it takes
            </th>
            <th scope="col" className="px-5 py-4 font-semibold">
              Doing it yourself
            </th>
            <th scope="col" className="px-5 py-4 font-semibold text-brand-700 dark:text-brand-400">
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
                  <Icon name="cross" className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                  {row.diy}
                </span>
              </td>
              <td className="px-5 py-4 font-medium">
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
    <div className="relative overflow-hidden rounded-[var(--radius-card)] bg-[#1c1a16] px-6 py-12 text-white sm:px-12">
      <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-plum-500/30 blur-3xl" />
      <div className="relative grid grid-cols-1 items-center gap-8 md:grid-cols-[1.5fr_1fr]">
        <div>
          <p className="font-mono text-xs font-medium uppercase tracking-[0.14em] text-brand-300">Talk to us</p>
          <h2 className="mt-2 text-balance text-3xl font-display font-normal tracking-tight">Real people behind every order</h2>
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
          <Link
            href="/contact"
            className="inline-flex h-12 w-full items-center justify-center rounded-lg border border-white/30 px-6 font-medium text-white hover:bg-white/10"
          >
            Send us a message
          </Link>
        </div>
      </div>
      <p className="relative mt-6 text-sm text-white/60">Office in {siteConfig.city} · Shipping worldwide</p>
    </div>
  );
}
