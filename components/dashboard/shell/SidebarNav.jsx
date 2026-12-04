"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import ShellIcon from "./icons";
import { NAVS } from "./nav";

/** @param {{ item: Object, pathname: string | null, onNavigate?: () => void }} props */
function NavItem({ item, pathname, onNavigate }) {
  const inside = (path) => pathname === path || pathname.startsWith(`${path}/`);
  // Sub-items only show while their section is open.
  if (item.parent && (pathname == null || !inside(item.parent))) return null;
  const active =
    pathname != null && (item.exact ? pathname === item.href : inside(item.href) && !item.not?.some((p) => inside(p)));
  const base = `group flex items-center gap-2.5 rounded-lg py-2 text-sm font-medium transition-colors ${item.parent ? "pl-8 pr-2.5" : "px-2.5"}`;

  if (item.soon) {
    return (
      <li>
        <span aria-disabled="true" className={`${base} cursor-default text-muted`}>
          <ShellIcon name={item.icon} className="h-[18px] w-[18px]" />
          {item.label}
          <span className="ml-auto rounded-md bg-ink/5 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted">Soon</span>
        </span>
      </li>
    );
  }
  return (
    <li>
      <Link
        href={item.href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={`${base} ${active ? "bg-surface text-ink shadow-[inset_0_0_0_1px_var(--line)]" : "text-muted hover:bg-ink/5 hover:text-ink"}`}
      >
        <ShellIcon name={item.icon} className={`${item.parent ? "h-4 w-4" : "h-[18px] w-[18px]"} ${active ? "text-brand-600 dark:text-brand-400" : ""}`} />
        {item.label}
      </Link>
    </li>
  );
}

/**
 * Sidebar link lists. Reads the pathname for the active state, so the layout
 * renders it inside <Suspense> with `pathname={null}` as the fallback.
 * @param {{ onNavigate?: () => void, area?: "buyer"|"seller" }} props
 */
export default function SidebarNav({ onNavigate, area = "buyer" }) {
  const pathname = usePathname();
  const nav = NAVS[area];
  return (
    <div className="flex flex-1 flex-col">
      <nav aria-label={nav.label} className="flex-1">
        <ul className="space-y-0.5">
          {nav.main.map((item) => (
            <NavItem key={item.href} item={item} pathname={pathname} onNavigate={onNavigate} />
          ))}
        </ul>
      </nav>
      <ul className="mt-4 space-y-0.5 border-t border-line pt-3">
        {nav.bottom.map((item) => (
          <NavItem key={item.href} item={item} pathname={pathname} onNavigate={onNavigate} />
        ))}
      </ul>
    </div>
  );
}

/**
 * Static fallback (no active highlight) while the pathname is unknown.
 * @param {{ area?: "buyer"|"seller" }} props
 */
export function SidebarNavFallback({ area = "buyer" }) {
  const nav = NAVS[area];
  return (
    <div className="flex flex-1 flex-col">
      <nav aria-label={nav.label} className="flex-1">
        <ul className="space-y-0.5">
          {nav.main.map((item) => (
            <NavItem key={item.href} item={item} pathname={null} />
          ))}
        </ul>
      </nav>
      <ul className="mt-4 space-y-0.5 border-t border-line pt-3">
        {nav.bottom.map((item) => (
          <NavItem key={item.href} item={item} pathname={null} />
        ))}
      </ul>
    </div>
  );
}
