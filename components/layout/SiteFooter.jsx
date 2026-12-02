import Link from "next/link";
import Logo from "@/components/ui/Logo";
import CurrentYear from "@/components/ui/CurrentYear";
import Icon from "@/components/marketing/Icon";
import ShellIcon from "@/components/dashboard/shell/icons";
import { siteConfig, whatsappDisplay, whatsappLink } from "@/lib/config";

const columns = [
  {
    title: "Platform",
    span: "lg:col-span-2",
    links: [
      { href: "/catalog", label: "Catalog" },
      { href: "/how-it-works", label: "How it works" },
      { href: "/pricing", label: "Pricing" },
      { href: "/signup", label: "Become a member" },
    ],
  },
  {
    title: "Support",
    span: "lg:col-span-3",
    links: [
      { href: "/about", label: "About us" },
      { href: "/help", label: "Help & FAQ" },
      { href: "/contact", label: "Contact us" },
      { href: "/login", label: "Member login" },
    ],
  },
  {
    title: "Legal",
    span: "lg:col-span-3",
    links: [
      { href: "/terms", label: "Terms & Conditions" },
      { href: "/privacy", label: "Privacy Policy" },
      { href: "/refund-policy", label: "Refund & Return Policy" },
      { href: "/shipping-policy", label: "Shipping & Delivery" },
      { href: "/cancellation-policy", label: "Cancellation Policy" },
    ],
  },
];

const PAYMENT_METHODS = ["PayFast", "JazzCash", "EasyPaisa", "Bank Transfer"];

/**
 * Public site footer: a flat call-to-action strip, a 12-column link grid
 * (brand + contact, Platform, Support, Legal) and a bottom bar with the
 * business address and accepted payment methods. Business details come from
 * siteConfig so they always match the policy pages and the PayFast application.
 * Flat by design: crisp borders, no gradients.
 */
export default function SiteFooter() {
  const { business, supportEmail } = siteConfig;
  return (
    <footer className="mt-auto border-t border-line bg-surface-2/60">
      {/* Pre-footer call to action */}
      <div className="mx-auto max-w-6xl px-4 pt-12 sm:px-6">
        <div className="flex flex-col gap-6 rounded-2xl border border-[#3d2a63] bg-[#2D1B4E] p-6 text-white sm:p-8 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">Ready to launch your store?</h2>
            <p className="mt-1.5 text-sm text-white/70 sm:text-base">Source inspected products globally. You sell, we handle the shipping.</p>
          </div>
          <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
            <Link
              href="/catalog"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-white/25 bg-white/5 px-5 text-sm font-medium text-white transition-colors hover:bg-white/10"
            >
              Browse Catalog
            </Link>
            <Link
              href="/signup"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-brand-400 bg-brand-400 px-5 text-sm font-semibold text-[#1c1a16] transition-colors hover:border-brand-300 hover:bg-brand-300"
            >
              Become a Member
              <ShellIcon name="arrow" className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>

      {/* Main grid */}
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-4 py-14 sm:px-6 md:grid-cols-2 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <Logo />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">
            Products from trusted makers around the world, inspected and delivered to your customers in Pakistan and abroad. You sell, we ship.
          </p>
          <a
            href={whatsappLink()}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 inline-flex items-center gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-sm font-medium text-emerald-800 transition-colors hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200 dark:hover:bg-emerald-950/70"
          >
            <Icon name="whatsapp" className="h-[18px] w-[18px]" />
            <span>
              <span className="sr-only">WhatsApp </span>
              {whatsappDisplay()}
            </span>
          </a>
          <a href={`mailto:${supportEmail}`} className="mt-3 flex w-fit items-center gap-2.5 text-sm text-muted transition-colors hover:text-ink">
            <ShellIcon name="mail" className="h-[18px] w-[18px]" />
            {supportEmail}
          </a>
        </div>

        {columns.map((col) => (
          <nav key={col.title} aria-label={col.title} className={col.span}>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-ink">{col.title}</h2>
            <ul className="mt-4 space-y-2.5">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-sm text-muted transition-colors hover:text-ink">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      {/* Bottom bar */}
      <div className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-5 text-xs text-muted sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <p className="leading-relaxed">
            © <CurrentYear /> {business.legalName} · {business.address}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <span>Prices in PKR · Secure payments:</span>
            <ul className="flex flex-wrap gap-1.5" aria-label="Accepted payment methods">
              {PAYMENT_METHODS.map((m) => (
                <li key={m} className="rounded border border-line bg-surface-2/70 px-2.5 py-1 text-xs font-medium text-ink/80">
                  {m}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </footer>
  );
}
