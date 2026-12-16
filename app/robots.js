import { siteConfig } from "@/lib/config";

/**
 * /robots.txt: crawl the public site, stay out of private areas and APIs.
 * @returns {import("next").MetadataRoute.Robots}
 */
export default function robots() {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/dashboard", "/seller", "/api/", "/auth/", "/uploads/", "/forgot-password", "/reset-password", "/catalog/"],
      },
    ],
    sitemap: new URL("/sitemap.xml", siteConfig.url).toString(),
    host: siteConfig.url,
  };
}
