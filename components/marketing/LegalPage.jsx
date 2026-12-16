import JsonLd, { breadcrumbLd } from "@/components/seo/JsonLd";
import Link from "next/link";
import { siteConfig, whatsappDisplay, whatsappLink } from "@/lib/config";

/** Links shown at the bottom of every policy page. */
export const POLICY_LINKS = [
  { href: "/terms", label: "Terms & Conditions" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/refund-policy", label: "Refund & Return Policy" },
  { href: "/shipping-policy", label: "Shipping & Delivery Policy" },
  { href: "/cancellation-policy", label: "Cancellation Policy" },
];

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/**
 * Layout for the policy pages: title, last-updated date, a short contents
 * list, numbered sections (paragraphs, bullet lists or tables) and the
 * business's contact details at the end.
 *
 * @param {Object} props
 * @param {string} props.title
 * @param {string} props.updated               e.g. "1 December 2026"
 * @param {string} [props.intro]
 * @param {{ heading: string, body: (string | { list: string[] } | { table: { head: string[], rows: string[][] } })[] }[]} props.sections
 */
export default function LegalPage({ title, updated, intro, sections, path }) {
  const b = siteConfig.business;
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:py-16">
      {path && <JsonLd data={breadcrumbLd([{ name: title, path }])} />}
      <h1 className="text-3xl font-display font-normal tracking-tight sm:text-4xl">{title}</h1>
      <p className="mt-2 text-sm text-muted">Last updated: {updated}</p>
      {intro && <p className="mt-6 text-pretty text-lg leading-relaxed text-muted">{intro}</p>}

      <nav aria-label="On this page" className="mt-8 rounded-2xl border border-line bg-surface p-5">
        <p className="text-sm font-semibold">On this page</p>
        <ol className="mt-2 grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          {sections.map((s, i) => (
            <li key={s.heading}>
              <a href={`#${slug(s.heading)}`} className="text-muted hover:text-ink hover:underline">
                {i + 1}. {s.heading}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <div className="mt-10 space-y-10">
        {sections.map((s, i) => (
          <section key={s.heading} id={slug(s.heading)} className="scroll-mt-24">
            <h2 className="text-xl font-bold">
              {i + 1}. {s.heading}
            </h2>
            {s.body.map((p, k) =>
              typeof p === "string" ? (
                <p key={k} className="mt-3 text-pretty leading-relaxed text-muted">
                  {p}
                </p>
              ) : p.list ? (
                <ul key={k} className="mt-3 list-disc space-y-1.5 pl-6 leading-relaxed text-muted">
                  {p.list.map((li) => (
                    <li key={li}>{li}</li>
                  ))}
                </ul>
              ) : (
                <div key={k} className="mt-4 overflow-x-auto rounded-xl border border-line">
                  <table className="w-full min-w-[28rem] text-left text-sm">
                    <thead className="bg-surface-2/60">
                      <tr>
                        {p.table.head.map((h) => (
                          <th key={h} scope="col" className="px-4 py-2.5 font-semibold">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {p.table.rows.map((r) => (
                        <tr key={r.join("|")}>
                          {r.map((c, ci) => (
                            <td key={ci} className="px-4 py-2.5 text-muted">
                              {c}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            )}
          </section>
        ))}
      </div>

      <section aria-labelledby="legal-contact" className="mt-12 rounded-2xl border border-line bg-surface p-6">
        <h2 id="legal-contact" className="text-lg font-semibold">
          Contact us
        </h2>
        <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted">Business</dt>
            <dd className="font-medium">{b.legalName}</dd>
          </div>
          <div>
            <dt className="text-muted">Address</dt>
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
          <div className="sm:col-span-2">
            <dt className="text-muted">Hours</dt>
            <dd className="font-medium">{b.hours}</dd>
          </div>
        </dl>
      </section>

      <nav aria-label="Policies" className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {POLICY_LINKS.map((l) => (
          <Link key={l.href} href={l.href} className="text-muted underline-offset-2 hover:text-ink hover:underline">
            {l.label}
          </Link>
        ))}
      </nav>
    </article>
  );
}
