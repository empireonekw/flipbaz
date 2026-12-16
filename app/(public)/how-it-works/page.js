import JsonLd, { breadcrumbLd } from "@/components/seo/JsonLd";
import Section from "@/components/marketing/Section";
import { AudienceGrid, ComparisonTable, ContactBlock, StepsList } from "@/components/marketing/Blocks";
import Button from "@/components/ui/Button";

export const metadata = {
  title: "How it works",
  description: "Join, list our products on your store, send us your orders, and we prepare and deliver them to your customers anywhere."
};

const orderJourney = [
  { status: "Awaiting payment", body: "You send the order with proof of payment for the item, our service charge and shipping." },
  { status: "Placed", body: "We verify your payment, then the order is placed and lined up with the right maker." },
  { status: "In production", body: "The item is made or pulled from stock and prepared for your buyer." },
  { status: "Quality check", body: "We inspect finish, sizing and faults and send you a video. Approve it, or ask for a remake at no extra cost." },
  { status: "Shipped", body: "The parcel goes to your customer by courier, local or international. You get the tracking number." },
  { status: "Delivered", body: "Your customer receives it. You keep the profit and the happy review." },
];

export default function HowItWorksPage() {
  return (
    <>
      <JsonLd data={breadcrumbLd([{ name: "How it works", path: "/how-it-works" }])} />
      <Section
        titleAs="h1"
        eyebrow="How it works"
        title="You sell. We check, pack and ship."
        intro="Flip Baz connects your online store to trusted makers around the world, so you can offer quality products without investing in stock."
      >
        <StepsList />
      </Section>

      <Section tone="tint" eyebrow="After you place an order" title="Every order, step by step" intro="Follow each stage live from your dashboard.">
        <ol className="mx-auto max-w-3xl space-y-4">
          {orderJourney.map((s, i) => (
            <li key={s.status} className="flex gap-4 rounded-2xl border border-line bg-surface p-5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-100 text-sm font-bold text-accent-800 dark:bg-accent-900/40 dark:text-accent-200">
                {i + 1}
              </span>
              <div>
                <h3 className="font-bold">{s.status}</h3>
                <p className="mt-1 text-sm text-muted">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </Section>

      <Section eyebrow="Who it's for" title="Made for every kind of online seller">
        <AudienceGrid />
      </Section>

      <Section tone="tint" title="Doing it yourself vs. with Flip Baz">
        <ComparisonTable />
        <div className="mt-10 text-center">
          <Button href="/pricing" variant="accent" size="lg">
            Pick a plan and start
          </Button>
        </div>
      </Section>

      <Section>
        <ContactBlock />
      </Section>
    </>
  );
}
