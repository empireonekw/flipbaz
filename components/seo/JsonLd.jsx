import { siteConfig } from "@/lib/config";

/**
 * Structured data (schema.org JSON-LD) as a <script> tag, rendered on the
 * server. `<` is escaped so text from the database can't close the tag.
 * @param {{ data: Object | Object[] }} props
 */
export default function JsonLd({ data }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

/** Absolute URL on this site. */
export const absUrl = (path = "/") => new URL(path, siteConfig.url).toString();

/** Flip Baz as an organisation (logo, contact, location, social profiles). */
export function organizationLd() {
  const sameAs = Object.values(siteConfig.social).filter(Boolean);
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": absUrl("/#organization"),
    name: siteConfig.name,
    url: absUrl("/"),
    logo: absUrl("/icon.png"),
    description: siteConfig.tagline,
    email: siteConfig.supportEmail,
    address: { "@type": "PostalAddress", addressLocality: "Bahawalpur", addressRegion: "Punjab", addressCountry: "PK" },
    contactPoint: [
      {
        "@type": "ContactPoint",
        contactType: "customer support",
        telephone: `+${siteConfig.whatsappNumber}`,
        email: siteConfig.supportEmail,
        areaServed: "PK",
        availableLanguage: ["English", "Urdu"],
      },
    ],
    ...(sameAs.length ? { sameAs } : {}),
  };
}

/** The website itself. */
export function websiteLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": absUrl("/#website"),
    name: siteConfig.name,
    url: absUrl("/"),
    inLanguage: "en",
    publisher: { "@id": absUrl("/#organization") },
  };
}

/**
 * Breadcrumb trail. Home is added first automatically.
 * @param {{ name: string, path: string }[]} items
 */
export function breadcrumbLd(items) {
  const all = [{ name: "Home", path: "/" }, ...items];
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: all.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: absUrl(it.path) })),
  };
}

/**
 * FAQ page from { q, a } pairs.
 * @param {{ q: string, a: string }[]} items
 */
export function faqLd(items) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
}

/**
 * The membership as a service with one offer per plan (prices in PKR).
 * @param {{ name: string, months: number, totalPrice: number }[]} plans
 */
export function membershipLd(plans) {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: `${siteConfig.name} membership`,
    serviceType: "Product sourcing and dropshipping fulfilment",
    provider: { "@id": absUrl("/#organization") },
    areaServed: "PK",
    url: absUrl("/pricing"),
    offers: plans.map((p) => ({
      "@type": "Offer",
      name: `${p.name} (${p.months} month${p.months === 1 ? "" : "s"})`,
      price: p.totalPrice,
      priceCurrency: "PKR",
      url: absUrl("/pricing"),
      availability: "https://schema.org/InStock",
    })),
  };
}
