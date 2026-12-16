import SiteHeader from "@/components/layout/SiteHeader";
import SiteFooter from "@/components/layout/SiteFooter";
import JsonLd, { organizationLd, websiteLd } from "@/components/seo/JsonLd";

/** Shell for all public marketing and catalog pages. */
export default function PublicLayout({ children }) {
  return (
    <>
      <JsonLd data={[organizationLd(), websiteLd()]} />
      <SiteHeader />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
