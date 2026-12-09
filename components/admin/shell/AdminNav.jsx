"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import ShellIcon from "@/components/dashboard/shell/icons";
import { ADMIN_NAV } from "./nav";
import useChatUnread from "@/components/chat/useChatUnread";

/** Is this link the current page? */
const isActive = (it, pathname) =>
  pathname != null && (it.exact ? pathname === it.href : pathname === it.href || pathname.startsWith(`${it.href}/`));

/** Count bubble (shows nothing for 0). */
function Badge({ n }) {
  if (!n) return null;
  return (
    <span className="min-w-5 rounded-full bg-accent-500 px-1.5 text-center text-[11px] font-semibold leading-5 text-white">
      {n > 99 ? "99+" : n}
      <span className="sr-only"> waiting</span>
    </span>
  );
}

/** One sidebar link. */
function NavLink({ it, pathname, badges, onNavigate }) {
  const on = isActive(it, pathname);
  return (
    <Link
      href={it.href}
      onClick={onNavigate}
      aria-current={on ? "page" : undefined}
      className={`flex items-center gap-2.5 rounded-full px-3 py-2 text-sm font-medium transition-colors ${
        on ? "bg-ink text-page" : "text-muted hover:bg-ink/5 hover:text-ink"
      }`}
    >
      <ShellIcon name={it.icon} className={`h-[18px] w-[18px] ${on ? "text-brand-300 dark:text-brand-700" : ""}`} />
      <span className="flex-1">{it.label}</span>
      <Badge n={it.badge ? badges[it.badge] ?? 0 : 0} />
    </Link>
  );
}

/**
 * Fold-out entry (e.g. Users → Buyers / Sellers). Opens by itself while one of
 * its pages is showing; the button opens or closes it. When closed, it shows
 * the children's counts added together so nothing waiting is hidden.
 */
function NavGroup({ it, pathname, badges, onNavigate }) {
  const listId = useId();
  const childOn = it.children.some((c) => isActive(c, pathname));
  const [choice, setChoice] = useState(null);
  const open = choice ?? childOn;
  const total = it.children.reduce((sum, c) => sum + (c.badge ? badges[c.badge] ?? 0 : 0), 0);
  return (
    <>
      <button
        type="button"
        onClick={() => setChoice(!open)}
        aria-expanded={open}
        aria-controls={listId}
        className={`flex w-full items-center gap-2.5 rounded-full px-3 py-2 text-sm font-medium transition-colors hover:bg-ink/5 hover:text-ink ${
          childOn ? "text-ink" : "text-muted"
        }`}
      >
        <ShellIcon name={it.icon} className="h-[18px] w-[18px]" />
        <span className="flex-1 text-left">{it.label}</span>
        {!open && <Badge n={total} />}
        <ShellIcon name="chevronDown" className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      <ul id={listId} hidden={!open} className="ml-[1.35rem] mt-0.5 space-y-0.5 border-l border-line pl-2">
        {it.children.map((c) => (
          <li key={c.href}>
            <NavLink it={c} pathname={pathname} badges={badges} onNavigate={onNavigate} />
          </li>
        ))}
      </ul>
    </>
  );
}

/**
 * Grouped admin links. Pathname comes in as a prop, so it also serves as the
 * static Suspense fallback with `pathname={null}`.
 * @param {{ pathname: string|null, badges?: Record<string, number>, onNavigate?: () => void }} props
 */
export function AdminNavList({ pathname, badges = {}, onNavigate }) {
  return (
    <nav aria-label="Admin" className="space-y-5">
      {ADMIN_NAV.map((g) => (
        <div key={g.title}>
          <p className="px-3 pb-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-muted">{g.title}</p>
          <ul className="space-y-0.5">
            {g.items.map((it) => (
              <li key={it.href ?? it.label}>
                {it.children ? (
                  <NavGroup it={it} pathname={pathname} badges={badges} onNavigate={onNavigate} />
                ) : (
                  <NavLink it={it} pathname={pathname} badges={badges} onNavigate={onNavigate} />
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** Live version: reads the pathname for the active item; the Chats count updates in real time. */
export default function AdminNav({ badges, onNavigate }) {
  const pathname = usePathname();
  const chats = useChatUnread(badges?.chats ?? 0);
  return <AdminNavList pathname={pathname} badges={{ ...badges, chats }} onNavigate={onNavigate} />;
}
