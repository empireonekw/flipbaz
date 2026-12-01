import Link from "next/link";
import Logo from "@/components/ui/Logo";
import CurrentYear from "@/components/ui/CurrentYear";
import { siteConfig, whatsappDisplay, whatsappLink } from "@/lib/config";

const columns = [
  {
    title: "Platform",
    links: [
      { href: "/catalog", label: "Catalog" },
      { href: "/how-it-works", label: "How it works" },
      { href: "/pricing", label: "Pricing" },
      { href: "/signup", label: "Become a member" },
    ],
  },
  {
    title: "Support",
    links: [
      { href: "/about", label: "About us" },
      { href: "/help", label: "Help & FAQ" },
      { href: "/contact", label: "Contact us" },
      { href: "/login", label: "Member login" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/terms", label: "Terms & Conditions" },
      { href: "/privacy", label: "Privacy Policy" },
      { href: "/refund-policy", label: "Refund & Return Policy" },
      { href: "/shipping-policy", label: "Shipping & Delivery" },
      { href: "/cancellation-policy", label: "Cancellation Policy" },
    ],
  },
];

/** Public site footer. */
export default function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-line bg-surface">
      <div className="mx-auto grid grid-cols-1 max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm text-muted">
            Products from trusted makers around the world, inspected and delivered to your customers
            in Pakistan and abroad. You sell, we ship.
          </p>
          <a
            href={whatsappLink()}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-brand-700 hover:underline dark:text-brand-400"
          >
            WhatsApp {whatsappDisplay()}
          </a>
        </div>
        {columns.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h2 className="text-sm font-semibold text-ink">{col.title}</h2>
            <ul className="mt-3 space-y-2">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-sm text-muted hover:text-ink">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            © <CurrentYear /> {siteConfig.business.legalName} · {siteConfig.business.address} ·{" "}
            <a href={`mailto:${siteConfig.supportEmail}`} className="hover:text-ink hover:underline">
              {siteConfig.supportEmail}
            </a>
          </p>
          <p>Prices in PKR · Secure online payments by PayFast · JazzCash · EasyPaisa · Bank transfer</p>
        </div>
      </div>
    </footer>
  );
}
