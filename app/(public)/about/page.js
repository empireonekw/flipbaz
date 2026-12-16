import JsonLd, { breadcrumbLd } from "@/components/seo/JsonLd";
import Link from "next/link";
import Section from "@/components/marketing/Section";
import { siteConfig, whatsappDisplay, whatsappLink } from "@/lib/config";

export const metadata = {
  title: "About us",
  description: "Flip Baz is a sourcing and fulfilment service from Bahawalpur, Pakistan: members sell our products online and we prepare, check and ship every order.",
};

const facts = [
  ["What we sell", "Leather goods, sportswear, fitness gear, gloves, hats and accessories, prepared to order and quality-checked."],
  ["Who we serve", "Online sellers on Daraz, Shopify, Etsy, eBay, Amazon, Instagram, Facebook and WhatsApp."],
  ["How you pay", "Membership plans and orders in PKR, by card, bank account or wallet through PayFast, or JazzCash, EasyPaisa and bank transfer."],
  ["Where we ship", "Every city in Pakistan, plus the Gulf, UK & Europe, North America, Australia, Asia and more."],
];

/** About page: who runs Flip Baz, what it does and how to reach us. */
export default function AboutPage() {
  const b = siteConfig.business;
  return (
    <>
      <JsonLd data={breadcrumbLd([{ name: "About us", path: "/about" }])} />
      <Section titleAs="h1" eyebrow="About us" title="We stock the products. You run the store." intro={`${b.legalName} helps people across Pakistan run online stores without buying stock. Our members list our products, and when they make a sale, we prepare the item, check it and ship it straight to their customer.`}>
        <div className="mx-auto max-w-3xl space-y-5 text-pretty leading-relaxed text-muted">
          <p>
            Starting an online store usually means spending a lot on stock before your first sale, finding makers you can trust,
            photographing products and packing every parcel yourself. We built Flip Baz to take those jobs off sellers&apos; hands.
          </p>
          <p>
            Our team in Bahawalpur works with workshops and suppliers we have vetted, keeps an inventory of products with photos and
            ready-made listing text, and handles quality checks, packing and courier booking for every order. Members pay a simple
            membership fee to access the inventory and only pay for a product after their own customer has bought it.
          </p>
        </div>

        <dl className="mx-auto mt-10 grid max-w-4xl grid-cols-1 gap-4 sm:grid-cols-2">
          {facts.map(([k, v]) => (
            <div key={k} className="rounded-2xl border border-line bg-surface p-5">
              <dt className="font-semibold">{k}</dt>
              <dd className="mt-1 text-sm text-muted">{v}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section tone="tint" eyebrow="Business details" title="Talk to us">
        <dl className="mx-auto grid max-w-3xl grid-cols-1 gap-x-8 gap-y-4 rounded-2xl border border-line bg-surface p-6 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted">Registered name</dt>
            <dd className="font-medium">{b.legalName}</dd>
          </div>
          <div>
            <dt className="text-muted">Office address</dt>
            <dd className="font-medium">{b.address}</dd>
          </div>
          <div>
            <dt className="text-muted">Email</dt>
            <dd>
              <a href={`mailto:${siteConfig.supportEmail}`} className="font-medium underline underline-offset-2">
                {siteConfig.supportEmail}
              </a>
            </dd>
          </div>
          <div>
            <dt className="text-muted">Phone / WhatsApp</dt>
            <dd>
              <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className="font-medium underline underline-offset-2">
                {whatsappDisplay()}
              </a>
            </dd>
          </div>
          <div>
            <dt className="text-muted">Hours</dt>
            <dd className="font-medium">{b.hours}</dd>
          </div>
          {b.ntn && (
            <div>
              <dt className="text-muted">NTN</dt>
              <dd className="font-medium">{b.ntn}</dd>
            </div>
          )}
        </dl>
        <p className="mt-6 text-center text-sm text-muted">
          Read our{" "}
          <Link href="/terms" className="underline underline-offset-2 hover:text-ink">Terms &amp; Conditions</Link>,{" "}
          <Link href="/refund-policy" className="underline underline-offset-2 hover:text-ink">Refund &amp; Return Policy</Link> and{" "}
          <Link href="/shipping-policy" className="underline underline-offset-2 hover:text-ink">Shipping &amp; Delivery Policy</Link>.
        </p>
      </Section>
    </>
  );
}
