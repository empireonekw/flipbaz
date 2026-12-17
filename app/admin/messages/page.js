import { Suspense } from "react";
import { deleteMessageAction, setReadAction } from "./actions";
import { AdminHeader, EmptyState, FilterTabs, Pagination, adminCard, one, withQuery } from "@/components/admin/AdminUI";
import InlineAction from "@/components/admin/InlineAction";
import { requireAdmin } from "@/lib/auth/dal";
import { MESSAGE_SENDERS, listMessages } from "@/lib/admin/messages";
import ReplyInChat from "./ReplyInChat";
import { whatsappLinkTo } from "@/lib/config";
import { formatDateTime } from "@/lib/format";

export const metadata = { title: "Messages · Admin" };

async function Inbox({ searchParams }) {
  await requireAdmin();
  const sp = await searchParams;
  const filter = one(sp.filter) === "unread" ? "unread" : "all";
  const who = MESSAGE_SENDERS[one(sp.who)] ? one(sp.who) : undefined;
  const { items, unread, counts, page, pages } = await listMessages({ filter, who, page: one(sp.page) });
  const href = (extra) => withQuery("/admin/messages", { filter: filter === "unread" ? "unread" : undefined, who, ...extra });
  const allCount = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <>
      <FilterTabs
        label="Messages"
        tabs={[
          { href: withQuery("/admin/messages", { who }), label: "All", active: filter === "all" },
          { href: withQuery("/admin/messages", { filter: "unread", who }), label: `Unread (${unread})`, active: filter === "unread" },
        ]}
      />
      <div className="mt-2">
        <FilterTabs
          label="Sender"
          tabs={[
            { href: href({ who: undefined }), label: `Everyone (${allCount})`, active: !who },
            ...Object.entries(MESSAGE_SENDERS).map(([k, label]) => ({ href: href({ who: k }), label: `${label} (${counts[k] ?? 0})`, active: who === k })),
          ]}
        />
      </div>
      {items.length === 0 ? (
        <div className="mt-5">
          <EmptyState>{filter === "unread" ? "No unread messages." : "No messages yet."}</EmptyState>
        </div>
      ) : (
        <ul className="mt-5 space-y-3">
          {items.map((m) => (
            <li key={m._id} className={`${adminCard} ${m.read ? "" : "border-brand-300 dark:border-brand-700"}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">
                    {!m.read && <span className="mr-2 inline-block h-2 w-2 rounded-full bg-accent-500 align-middle" aria-label="Unread" />}
                    {m.name}
                    <span
                      className={`ml-2 rounded-full px-2 py-0.5 align-middle text-[11px] font-semibold ${
                        m.who === "seller"
                          ? "bg-plum-900 text-white dark:bg-plum-300 dark:text-plum-950"
                          : m.who === "buyer"
                            ? "bg-plum-100 text-plum-900 dark:bg-plum-900 dark:text-plum-100"
                            : "bg-surface-2 text-muted"
                      }`}
                    >
                      {m.who === "seller" ? `Seller${m.account?.storeName ? ` · ${m.account.storeName}` : ""}` : m.who === "buyer" ? "Buyer" : m.who === "admin" ? "Admin" : "Visitor"}
                    </span>
                  </p>
                  <p className="text-sm text-muted">
                    <a href={`mailto:${m.email}`} className="underline">
                      {m.email}
                    </a>
                    {m.phone && (
                      <>
                        {" · "}
                        <a href={whatsappLinkTo(m.phone)} target="_blank" rel="noopener noreferrer" className="underline">
                          {m.phone} (WhatsApp)
                        </a>
                      </>
                    )}
                  </p>
                </div>
                <p className="text-xs text-muted">{formatDateTime(m.createdAt)}</p>
              </div>
              <p className="mt-3 whitespace-pre-line text-sm">{m.message}</p>
              <div className="mt-4 flex flex-wrap items-start gap-2">
                {(m.who === "buyer" || m.who === "seller") && <ReplyInChat id={m._id} firstName={String(m.name ?? "").split(" ")[0] || "there"} />}
                <InlineAction action={setReadAction} fields={{ id: m._id, read: m.read ? "false" : "true" }} label={m.read ? "Mark unread" : "Mark read"} />
                <InlineAction action={deleteMessageAction} fields={{ id: m._id }} label="Delete" confirm="Delete message?" variant="danger" />
              </div>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={page} pages={pages} hrefFor={(n) => href({ page: n })} />
    </>
  );
}

export default function AdminMessagesPage({ searchParams }) {
  return (
    <>
      <AdminHeader title="Messages" description="From the contact form. Buyers and sellers can be answered in their chat; visitors by email or WhatsApp." />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-[var(--radius-card)] bg-surface-2" />}>
        <Inbox searchParams={searchParams} />
      </Suspense>
    </>
  );
}
