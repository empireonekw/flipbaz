import { Suspense } from "react";
import Section, { Eyebrow } from "@/components/marketing/Section";
import FaqList from "@/components/marketing/FaqList";
import Icon from "@/components/marketing/Icon";
import { AudienceGrid, BenefitsGrid, ComparisonTable, ContactBlock, FinalCta, MarketplaceStrip, StepsList } from "@/components/marketing/Blocks";
import { CatalogPreview, GridSkeleton, PricingPlans } from "@/components/marketing/DataSections";
import { LockGlyph } from "@/components/catalog/LockedCatalog";
import Button from "@/components/ui/Button";
import VideoShowcase from "@/components/marketing/VideoShowcase";
import HeroMarquee from "@/components/marketing/HeroMarquee";
import { faqs } from "@/lib/content";
import JsonLd, { faqLd } from "@/components/seo/JsonLd";

/**
 * Landing page. Static sections prerender; the catalog preview and plans
 * stream in from the database at request time. Products stay locked (teaser
 * only) until the visitor has an active plan: see lib/catalog.js.
 */
export default function HomePage() {
  return (
    <>
      <JsonLd data={faqLd(faqs.slice(0, 8))} />
      {/* Hero */}
      <section className="relative -mt-16 overflow-hidden pt-16">
        <div aria-hidden="true" className="dot-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,#000_30%,transparent_75%)]" />
        <div className="relative mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 pb-16 pt-10 sm:px-6 sm:pt-20 lg:grid-cols-[1.1fr_1fr] lg:pb-24">
          <div>
            <Eyebrow>Sourced worldwide · Delivered worldwide</Eyebrow>
            <h1 className="mt-6 text-balance font-display text-[2.75rem] font-normal leading-[1] tracking-tight sm:text-6xl lg:text-7xl">
              Sell products from around the world.{" "}
              <span className="relative inline-block whitespace-nowrap italic text-brand-700 dark:text-brand-400">
                Hold zero stock.
                <svg aria-hidden="true" viewBox="0 0 300 14" preserveAspectRatio="none" className="absolute -bottom-2 left-0 h-3 w-full text-brand-400">
                  <path d="M2 10C60 3 140 2 298 7" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                </svg>
              </span>
            </h1>
            <p className="mt-7 max-w-xl text-pretty text-lg leading-relaxed text-muted">
              Leather goods, sportswear, fitness gear, accessories and more from makers we trust. List them on
              your store. When a buyer orders, we inspect it, pack it and ship it to their door, in Pakistan or
              abroad.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button href="/signup" variant="accent" size="lg" className="group">
                Create free account
                <Icon name="arrow" className="h-5 w-5 transition-transform group-hover:translate-x-1" />
              </Button>
              <Button href="#how" variant="outline" size="lg">
                See how it works
              </Button>
            </div>
            <p className="mt-4 inline-flex items-center gap-2 text-sm text-muted">
              <LockGlyph className="h-3.5 w-3.5" />
              Products and prices unlock once your plan is active.
            </p>
            <ul className="mt-10 flex flex-wrap gap-2">
              {["No minimum orders", "Every item inspected", "Local & international delivery"].map((t) => (
                <li key={t} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-ink/80">
                  <Icon name="check" className="h-4 w-4 shrink-0 text-brand-600 dark:text-brand-400" />
                  {t}
                </li>
              ))}
            </ul>
          </div>
          {/* Keeps the right half free on wide screens; the photos fill it below. */}
          <div aria-hidden="true" className="hidden lg:block" />
        </div>
        <HeroMarquee className="mx-auto mb-12 h-[440px] max-w-md px-4 sm:h-[520px] lg:absolute lg:bottom-0 lg:right-[max(1.5rem,calc((100%-72rem)/2+1.5rem))] lg:top-16 lg:mb-0 lg:h-auto lg:w-[min(42%,30rem)] lg:max-w-none lg:px-0" />
      </section>

      <MarketplaceStrip />

      <Section id="who" eyebrow="Who it's for" title="Made for anyone who sells online" intro="Just starting out or adding a new line to a busy store, the setup is the same.">
        <AudienceGrid />
      </Section>

      <Section id="how" tone="ink" eyebrow="How it works" title="You sell. We handle the rest." intro="Nothing to buy up front. You only pay for an item after your buyer has paid you.">
        <StepsList onDark />
      </Section>

      <VideoShowcase />

      <Section id="benefits" compact eyebrow="Member benefits" title="Everything that comes with your plan">
        <BenefitsGrid />
      </Section>

      <Section
        id="catalog-preview"
        tone="tint"
        eyebrow="The inventory"
        title="A first look at what you can sell"
        intro="A small sample of the range. Product details, wholesale prices and listing photos open as soon as your plan is active."
      >
        <Suspense fallback={<GridSkeleton count={4} />}>
          <CatalogPreview limit={4} />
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

      <Section id="pricing" eyebrow="Pricing" title="One plan. The whole inventory." intro="Pay once for the length you choose. Longer plans cost less per month, with nothing added on top.">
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
