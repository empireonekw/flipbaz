import Link from "next/link";
import { Suspense } from "react";
import Section from "@/components/marketing/Section";
import FaqList from "@/components/marketing/FaqList";
import { BenefitsGrid } from "@/components/marketing/Blocks";
import { GridSkeleton, PricingPlans } from "@/components/marketing/DataSections";
import { faqs } from "@/lib/content";
import JsonLd, { breadcrumbLd } from "@/components/seo/JsonLd";

export const metadata = {
  title: "Pricing",
  description: "Membership plans for Flip Baz sellers. Pay monthly, or save with 3, 6 and 12-month plans.",
};

const pricingFaqs = faqs.filter((f) => /membership|pay|ends/i.test(f.q));

export default function PricingPage() {
  return (
    <>
      <JsonLd data={breadcrumbLd([{ name: "Pricing", path: "/pricing" }])} />
      <Section
        titleAs="h1"
        eyebrow="Pricing"
        title="Choose how long you want to sell with us"
        intro="Every plan unlocks the full inventory, wholesale prices and order fulfilment. Longer plans simply cost less per month."
      >
        <Suspense fallback={<GridSkeleton count={4} tall />}>
          <PricingPlans />
        </Suspense>
        <p className="mt-8 text-center text-sm text-muted">
          All prices in Pakistani rupees (PKR). Each plan is a one-time payment with no automatic renewal. Pay by JazzCash, EasyPaisa or bank
          transfer; card payments through PayFast are coming soon. Your membership starts the moment we confirm payment.
        </p>
        <p className="mt-3 text-center text-sm text-muted">
          Have your own products to sell?{" "}
          <Link href="/signup?type=seller" className="font-semibold text-brand-700 underline-offset-4 hover:underline dark:text-brand-400">
            Join as a seller
          </Link>
          : listing is free for now, after a quick CNIC verification.
        </p>
      </Section>
      <Section tone="tint" title="Included with every plan">
        <BenefitsGrid />
      </Section>
      <Section title="Billing questions">
        <FaqList items={pricingFaqs} />
      </Section>
    </>
  );
}
