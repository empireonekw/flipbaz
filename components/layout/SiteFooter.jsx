import Link from "next/link";
import CurrentYear from "@/components/ui/CurrentYear";
import Icon from "@/components/marketing/Icon";
import SubscribeForm from "./SubscribeForm";
import { siteConfig, whatsappDisplay, whatsappLink } from "@/lib/config";

const columns = [
  {
    title: "Platform",
    links: [
      { href: "/catalog", label: "Inventory" },
      { href: "/how-it-works", label: "How it works" },
      { href: "/pricing", label: "Pricing" },
      { href: "/signup", label: "Become a member" },
    ],
  },
  {
    title: "Help",
    links: [
      { href: "/about", label: "About us" },
      { href: "/help", label: "Help & FAQ" },
      { href: "/contact", label: "Contact us" },
      { href: "/login", label: "Member login" },
    ],
  },
];

const legal = [
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms & conditions" },
  { href: "/refund-policy", label: "Refunds" },
  { href: "/shipping-policy", label: "Shipping" },
  { href: "/cancellation-policy", label: "Cancellation" },
];

const SOCIAL_LABELS = { facebook: "Facebook", instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube" };

/**
 * Public site footer: always-dark, framed by thin brand-teal bars. Top row:
 * tagline + "Get in touch" email box; then contact details, link columns and
 * social icons; bottom row: copyright with the business address (kept for
 * payment-gateway checks) and the policy links. Business details come from
 * siteConfig so they match the policy pages.
 */
export default function SiteFooter() {
  const { business, supportEmail, social } = siteConfig;
  const socials = Object.entries(social).filter(([, url]) => url);
  const heading = "font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-white/50";
  const link = "text-sm text-white/85 transition-colors hover:text-brand-300";

  return (
    <footer className="stripe-host mt-auto bg-[#0f1a30] text-white">
      <div aria-hidden="true" className="stripe-band" />
      <div className="mx-auto max-w-6xl px-4 pt-14 sm:px-6 sm:pt-16">
        {/* Tagline + Get in touch */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 lg:items-center">
          <p className="max-w-md text-balance font-display text-3xl font-normal leading-tight tracking-tight sm:text-4xl">
            Sell worldwide. <span className="italic text-brand-300">Hold zero stock.</span>
          </p>
          <div className="lg:justify-self-end lg:w-full lg:max-w-md">
            <h2 className="mb-3 text-lg font-medium">Get in touch!</h2>
            <SubscribeForm />
          </div>
        </div>

        {/* Columns */}
        <div className="mt-14 grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-4">
          <div className="col-span-2 md:col-span-1">
            <h2 className={heading}>Contact information</h2>
            <ul className="mt-4 space-y-3">
              <li>
                <a href={`mailto:${supportEmail}`} className={`inline-flex items-center gap-2.5 ${link}`}>
                  <Icon name="mail" className="h-[18px] w-[18px] shrink-0 text-brand-400" />
                  {supportEmail}
                </a>
              </li>
              <li>
                <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-2.5 ${link}`}>
                  <Icon name="whatsapp" className="h-[18px] w-[18px] shrink-0 text-brand-400" />
                  <span>
                    <span className="sr-only">WhatsApp </span>
                    {whatsappDisplay()}
                  </span>
                </a>
              </li>
              <li className="flex items-start gap-2.5 text-sm text-white/70">
                <Icon name="pin" className="mt-0.5 h-[18px] w-[18px] shrink-0 text-brand-400" />
                {siteConfig.city}
              </li>
            </ul>
          </div>

          {columns.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <h2 className={heading}>{col.title}</h2>
              <ul className="mt-4 space-y-3">
                {col.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className={link}>
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}

          <div>
            <h2 className={heading}>Follow us</h2>
            <ul className="mt-4 flex flex-wrap gap-3">
              <li>
                <a
                  href={whatsappLink()}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="WhatsApp"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#0f1a30] transition-colors hover:bg-brand-300"
                >
                  <Icon name="whatsapp" className="h-5 w-5" />
                </a>
              </li>
              {socials.map(([key, url]) => (
                <li key={key}>
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={SOCIAL_LABELS[key]}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#0f1a30] transition-colors hover:bg-brand-300"
                  >
                    <Icon name={key} className="h-5 w-5" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-14 flex flex-col gap-4 border-t border-white/15 py-7 text-xs text-white/60 lg:flex-row lg:items-center lg:justify-between">
          <p className="leading-relaxed">
            © <CurrentYear /> {business.legalName}. All rights reserved. · {business.address}
          </p>
          <nav aria-label="Legal">
            <ul className="flex flex-wrap gap-x-6 gap-y-2">
              {legal.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-white/70 transition-colors hover:text-white">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
      <div aria-hidden="true" className="h-2 bg-brand-400" />
    </footer>
  );
}
