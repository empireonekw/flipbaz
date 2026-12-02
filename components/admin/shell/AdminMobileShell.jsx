"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LogoImage } from "@/components/ui/Logo";
import ShellIcon from "@/components/dashboard/shell/icons";
import useChatUnread from "@/components/chat/useChatUnread";

/**
 * Phone/tablet top bar for the admin panel with a slide-in drawer. The drawer
 * shows the same server-rendered sidebar (passed in as `sidebar`) and closes
 * when any link in it is followed.
 * @param {{ sidebar: React.ReactNode }} props
 */
export default function AdminMobileShell({ sidebar }) {
  const [open, setOpen] = useState(false);
  const chats = useChatUnread(0);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <div className="lg:hidden">
      <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-rail px-4 text-ink">
        <Link href="/admin" aria-label="FlipBaz admin home" className="flex items-center gap-2">
          <LogoImage tone="auto" className="h-7 w-auto" priority />
          <span className="rounded-md bg-accent-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-accent-800 dark:bg-accent-900/40 dark:text-accent-200">Admin</span>
        </Link>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={chats ? `Open menu, ${chats} unread chat ${chats === 1 ? "message" : "messages"}` : "Open menu"}
          aria-expanded={open}
          className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl hover:bg-ink/5"
        >
          <ShellIcon name="menu" className="h-6 w-6" />
          {chats > 0 && <span aria-hidden="true" className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-accent-500 ring-2 ring-rail" />}
        </button>
      </div>

      {open && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Admin menu">
          <button type="button" aria-label="Close menu" onClick={() => setOpen(false)} className="absolute inset-0 bg-black/50" />
          <div
            className="no-scrollbar absolute inset-y-0 left-0 flex w-[min(19rem,88vw)] flex-col overflow-y-auto bg-rail px-3 pb-4 pt-3 text-ink shadow-2xl"
            onClick={(e) => e.target.closest("a") && setOpen(false)}
          >
            <div className="mb-3 flex justify-end">
              <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="inline-flex h-10 w-10 items-center justify-center rounded-xl hover:bg-ink/5">
                <ShellIcon name="close" />
              </button>
            </div>
            {sidebar}
          </div>
        </div>
      )}
    </div>
  );
}
