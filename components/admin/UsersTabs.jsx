import { Suspense } from "react";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth/dal";
import { countUsersByRole } from "@/lib/admin/users";

/** The four Users tabs: label, where it goes and which count it shows. */
const TABS = [
  { key: "all", label: "All", href: "/admin/users", count: "ALL" },
  { key: "buyers", label: "Buyers", href: "/admin/members", count: "BUYER" },
  { key: "sellers", label: "Sellers", href: "/admin/sellers", count: "SELLER" },
  { key: "admins", label: "Admins", href: "/admin/users?role=admin", count: "ADMIN" },
];

/** The tab strip itself; `counts` is empty while they load. */
function Strip({ active, counts = {} }) {
  return (
    <nav aria-label="Users" className="no-scrollbar mb-6 overflow-x-auto">
      <ul className="inline-flex gap-1 rounded-2xl border border-line bg-surface-2/70 p-1">
        {TABS.map((t) => {
          const on = t.key === active;
          return (
            <li key={t.key}>
              <Link
                href={t.href}
                aria-current={on ? "page" : undefined}
                className={`flex items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-medium transition-colors ${
                  on ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink"
                }`}
              >
                {t.label}
                <span className={`tabular-nums text-xs ${on ? "text-ink/70" : "text-muted/80"}`}>{counts[t.count] ?? ""}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

async function CountedStrip({ active }) {
  // Admin only, and read per request (never baked into the prerendered page).
  await requireAdmin();
  const counts = await countUsersByRole();
  return <Strip active={active} counts={counts} />;
}

/**
 * Tabs across the top of Admin → Users: All · Buyers · Sellers · Admins, each
 * with its count. Buyers and Sellers open their own pages (/admin/members,
 * /admin/sellers), so their search, filters and actions stay as they are.
 * @param {{ active: "all"|"buyers"|"sellers"|"admins" }} props
 */
export default function UsersTabs({ active }) {
  return (
    <Suspense fallback={<Strip active={active} />}>
      <CountedStrip active={active} />
    </Suspense>
  );
}
