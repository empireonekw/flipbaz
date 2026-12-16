import { siteConfig } from "@/lib/config";

/**
 * /sitemap.xml: the public pages search engines should index. Member areas
 * (dashboard, seller, admin) are private and left out; product pages are left
 * out too, as their details are members-only.
 * @returns {import("next").MetadataRoute.Sitemap}
 */
export default function sitemap() {
  const pages = [
    ["/", 1, "weekly"],
    ["/pricing", 0.9, "weekly"],
    ["/how-it-works", 0.8, "monthly"],
    ["/catalog", 0.8, "daily"],
    ["/help", 0.7, "monthly"],
    ["/about", 0.6, "monthly"],
    ["/contact", 0.6, "yearly"],
    ["/signup", 0.5, "yearly"],
    ["/login", 0.3, "yearly"],
    ["/shipping-policy", 0.3, "yearly"],
    ["/refund-policy", 0.3, "yearly"],
    ["/cancellation-policy", 0.3, "yearly"],
    ["/privacy", 0.2, "yearly"],
    ["/terms", 0.2, "yearly"],
  ];
  return pages.map(([path, priority, changeFrequency]) => ({
    url: new URL(path, siteConfig.url).toString(),
    changeFrequency,
    priority,
  }));
}
