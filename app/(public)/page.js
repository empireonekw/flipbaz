import { Suspense } from "react";
import Image from "next/image";
import Section from "@/components/marketing/Section";
import FaqList from "@/components/marketing/FaqList";
import Icon from "@/components/marketing/Icon";
import { AudienceGrid, BenefitsGrid, ComparisonTable, ContactBlock, FinalCta, MarketplaceStrip, StepsList } from "@/components/marketing/Blocks";
import { CatalogPreview, GridSkeleton, PricingPlans } from "@/components/marketing/DataSections";
import { LockGlyph } from "@/components/catalog/LockedCatalog";
import Button from "@/components/ui/Button";
import { faqs } from "@/lib/content";

/** Photo card used in the hero collage. */
function HeroPhoto({ src, alt, className, sizes, eager = false, lcp = false, children }) {
  return (
    <div className={`absolute overflow-hidden rounded-[var(--radius-card)] border border-white/60 bg-surface shadow-xl dark:border-white/10 ${className}`}>
      <Image src={src} alt={alt} fill sizes={sizes} loading={eager || lcp ? "eager" : undefined} fetchPriority={lcp ? "high" : undefined} className="object-cover" />
      {children}
    </div>
  );
}

/** Right-hand hero collage: three product photos and two status chips. */
function HeroCollage() {
  return (
    <div className="relative mx-auto h-[380px] w-full max-w-md sm:h-[460px] lg:max-w-none">
      <div aria-hidden="true" className="absolute inset-x-6 top-8 bottom-4 rounded-[2rem] bg-gradient-to-br from-brand-100 via-surface-2 to-plum-100 dark:from-brand-950 dark:via-surface-2 dark:to-plum-950" />
      <HeroPhoto
        src="/seed/photos/classic-biker-leather-jacket-1.jpg"
        alt="Leather biker jacket"
        lcp
        sizes="(min-width: 1024px) 320px, 60vw"
        className="right-2 top-0 h-[78%] w-[62%] rotate-[2deg]"
      />
      <HeroPhoto
        src="/seed/photos/leather-laptop-messenger-bag-1.jpg"
        alt="Leather laptop messenger bag"
        eager
        sizes="(min-width: 1024px) 200px, 40vw"
        className="left-0 top-10 h-[42%] w-[40%] -rotate-[4deg]"
      />
      <HeroPhoto
        src="/seed/photos/pro-training-boxing-gloves-2.jpg"
        alt="Training boxing gloves"
        sizes="(min-width: 1024px) 220px, 45vw"
        className="bottom-2 left-[8%] h-[44%] w-[44%] rotate-[1deg]"
      >
        <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-[#1c1a16]/80 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">
          <LockGlyph className="h-3 w-3" />
          Members only
        </span>
      </HeroPhoto>
      <div aria-hidden="true" className="absolute bottom-10 right-0 flex items-center gap-3 rounded-2xl border border-line bg-surface/95 px-4 py-3 shadow-lg backdrop-blur sm:right-4">
        <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
          <Icon name="truck" className="h-5 w-5" />
        </span>
        <span className="text-sm leading-tight">
          <span className="block font-semibold">Shipped to your buyer</span>
          <span className="text-xs text-muted">Checked, packed, tracked</span>
        </span>
      </div>
    </div>
  );
}

/**
 * Landing page. Static sections prerender; the catalog preview and plans
 * stream in from the database at request time. Products stay locked (teaser
 * only) until the visitor has an active plan: see lib/catalog.js.
 */
export default function HomePage() {
  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div aria-hidden="true" className="pointer-events-none absolute -left-40 top-0 h-[28rem] w-[28rem] rounded-full bg-brand-200/30 blur-3xl dark:bg-brand-900/20" />
        <div className="relative mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 pb-14 pt-10 sm:px-6 sm:pt-16 lg:grid-cols-[1.05fr_1fr] lg:pb-20">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs font-semibold text-muted">
              <span className="h-2 w-2 rounded-full bg-brand-500" aria-hidden="true" />
              Sourced worldwide · Delivered worldwide
            </p>
            <h1 className="mt-5 text-balance font-display text-4xl font-normal leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
              Sell products from around the world.{" "}
              <span className="text-brand-700 dark:text-brand-400">Hold zero stock.</span>
            </h1>
            <p className="mt-5 max-w-xl text-pretty text-lg text-muted">
              Leather goods, sportswear, fitness gear, accessories and more from makers we trust. List them on
              your store. When a buyer orders, we inspect it, pack it and ship it to their door, in Pakistan or
              abroad.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button href="/signup" variant="accent" size="lg">
                Create free account
                <Icon name="arrow" className="h-5 w-5" />
              </Button>
              <Button href="#how" variant="outline" size="lg">
                See how it works
              </Button>
            </div>
            <p className="mt-4 inline-flex items-center gap-2 text-sm text-muted">
              <LockGlyph className="h-3.5 w-3.5" />
              Products and prices unlock once your plan is active.
            </p>
            <ul className="mt-8 grid grid-cols-1 gap-3 border-t border-line pt-6 text-sm text-muted sm:grid-cols-3">
              {["No minimum orders", "Every item inspected", "Local & international delivery"].map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <Icon name="check" className="h-4 w-4 shrink-0 text-brand-600 dark:text-brand-400" />
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <HeroCollage />
        </div>
      </section>

      <MarketplaceStrip />

      <Section id="who" eyebrow="Who it's for" title="Made for anyone who sells online" intro="Just starting out or adding a new line to a busy store, the setup is the same.">
        <AudienceGrid />
      </Section>

      <Section id="how" tone="ink" eyebrow="How it works" title="You sell. We handle the rest." intro="Nothing to buy up front. You only pay for an item after your buyer has paid you.">
        <div aria-hidden="true" className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-brand-600/25 blur-3xl" />
        <div className="relative">
          <StepsList onDark />
        </div>
      </Section>

      <Section id="benefits" eyebrow="Member benefits" title="Everything that comes with your plan">
        <BenefitsGrid />
      </Section>

      <Section
        id="catalog-preview"
        tone="tint"
        eyebrow="The catalog"
        title="A first look at what you can sell"
        intro="A small sample of the range. Product details, wholesale prices and listing photos open as soon as your plan is active."
      >
        <Suspense fallback={<GridSkeleton />}>
          <CatalogPreview />
        </Suspense>
      </Section>

      <Section id="compare" eyebrow="Why Flip Baz" title="Skip the hard parts of selling" intro="What it takes to source and ship on your own, next to what it takes with us.">
        <ComparisonTable />
      </Section>

      <Section id="contact" className="pt-0 sm:pt-0">
        <ContactBlock />
      </Section>

      <Section id="faq" tone="tint" eyebrow="FAQ" title="Questions sellers ask us">
        <FaqList items={faqs.slice(0, 8)} />
      </Section>

      <Section id="pricing" eyebrow="Pricing" title="One plan. The whole catalog." intro="Pay once for the length you choose. Longer plans cost less per month, with nothing added on top.">
        <Suspense fallback={<GridSkeleton count={4} tall />}>
          <PricingPlans />
        </Suspense>
      </Section>

      <section aria-label="Get started" className="px-4 pb-16 sm:px-6 sm:pb-20">
        <div className="mx-auto max-w-6xl">
          <FinalCta />
        </div>
      </section>
    </>
  );
}
