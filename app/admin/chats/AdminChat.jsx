"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import ChatThread from "@/components/chat/ChatThread";
import ChatComposer from "@/components/chat/ChatComposer";
import { inputClass } from "@/components/ui/Field";
import { ensureRole, getSocket, request } from "@/lib/socket-client";
import ReplyInChat from "@/app/admin/messages/ReplyInChat";
import { whatsappLinkTo } from "@/lib/config";

const ago = (iso) => {
  if (!iso) return "";
  const d = Date.now() - new Date(iso).getTime();
  if (d < 60e3) return "now";
  if (d < 3600e3) return `${Math.floor(d / 60e3)}m`;
  if (d < 86400e3) return `${Math.floor(d / 3600e3)}h`;
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(new Date(iso));
};


/** Upload a photo to the chat; resolves to the saved message. */
async function postChatImage(file, caption, conversationId) {
  const fd = new FormData();
  fd.append("image", file);
  if (caption) fd.append("caption", caption);
  if (conversationId) fd.append("conversationId", conversationId);
  const res = await fetch("/api/chat-image", { method: "POST", body: fd });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.message) throw new Error(data.error || "Couldn't send the photo. Please try again.");
  return data.message;
}

/**
 * Admin support inbox: conversation list + live thread.
 * @param {{ initial: Object[] }} props  conversations rendered on the server
 */
export default function AdminChat({ initial, forms = [], formsUnread = 0 }) {
  const [convs, setConvs] = useState(initial);
  const [activeId, setActiveId] = useState(null);
  const [tab, setTab] = useState("BUYER");
  const [formId, setFormId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [typing, setTyping] = useState({});
  const [connected, setConnected] = useState(false);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");
  // False when this browser is now signed in as someone other than an admin.
  const [isAdminSession, setIsAdminSession] = useState(true);
  const activeRef = useRef(null);
  const timers = useRef({});

  useEffect(() => {
    activeRef.current = activeId;
  }, [activeId]);

  const upsertConv = useCallback((c) => {
    setConvs((list) => {
      const rest = list.filter((x) => x._id !== c._id);
      const merged = activeRef.current === c._id ? { ...c, adminUnread: 0 } : c;
      return [merged, ...rest];
    });
  }, []);

  useEffect(() => {
    const socket = getSocket();
    const onConnect = () => {
      setConnected(true);
      ensureRole("ADMIN").then(setIsAdminSession);
    };
    const onDisconnect = () => setConnected(false);
    const onMessage = (m) => {
      if (m.conversation === activeRef.current) {
        setMessages((list) => (list.some((x) => x._id === m._id) ? list : [...list, m]));
        if (m.role !== "ADMIN") request("chat:read", { conversationId: m.conversation }).catch(() => {});
      }
      setTyping((t) => ({ ...t, [m.conversation]: null }));
    };
    const onConv = (c) => upsertConv(c);
    const onTyping = (t) => {
      if (t.role === "ADMIN") return;
      setTyping((all) => ({ ...all, [t.conversationId]: `${t.name ?? "Someone"} is typing…` }));
      clearTimeout(timers.current[t.conversationId]);
      timers.current[t.conversationId] = setTimeout(() => setTyping((all) => ({ ...all, [t.conversationId]: null })), 3500);
    };
    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("chat:message", onMessage);
    socket.on("chat:conversation", onConv);
    socket.on("chat:typing", onTyping);
    if (socket.connected) onConnect();
    const allTimers = timers.current;
    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("chat:message", onMessage);
      socket.off("chat:conversation", onConv);
      socket.off("chat:typing", onTyping);
      Object.values(allTimers).forEach(clearTimeout);
    };
  }, [upsertConv]);

  async function openConv(id) {
    setActiveId(id);
    setMessages([]);
    setError("");
    try {
      const r = await request("chat:history", { conversationId: id });
      setMessages(r.messages);
      setHasMore(r.hasMore);
      setConvs((list) => list.map((c) => (c._id === id ? { ...c, adminUnread: 0 } : c)));
    } catch (e) {
      setError(e.message);
    }
  }

  async function loadOlder() {
    const before = messages[0]?.createdAt;
    const r = await request("chat:history", { conversationId: activeId, before }).catch((e) => setError(e.message));
    if (r) {
      setMessages((list) => [...r.messages.filter((m) => !list.some((x) => x._id === m._id)), ...list]);
      setHasMore(r.hasMore);
    }
  }

  async function send(body) {
    setError("");
    if (!(await ensureRole("ADMIN"))) {
      setIsAdminSession(false);
      throw new Error("Not signed in as admin");
    }
    try {
      const r = await request("chat:send", { conversationId: activeId, body });
      setMessages((list) => (list.some((x) => x._id === r.message._id) ? list : [...list, r.message]));
    } catch (e) {
      setError(e.message);
      throw e;
    }
  }

  async function sendImage(file, caption) {
    setError("");
    if (!(await ensureRole("ADMIN"))) {
      setIsAdminSession(false);
      throw new Error("Not signed in as admin");
    }
    try {
      const m = await postChatImage(file, caption, activeId);
      setMessages((list) => (list.some((x) => x._id === m._id) ? list : [...list, m]));
    } catch (e) {
      setError(e.message);
      throw e;
    }
  }

  async function search(e) {
    e.preventDefault();
    try {
      const r = await request("chat:conversations", { q });
      setConvs(r.conversations);
    } catch (err) {
      setError(err.message);
    }
  }

  const active = convs.find((c) => c._id === activeId);
  // Buyers and sellers are answered separately: one tab each, with unread counts.
  const kindOf = (c) => (c.kind === "SELLER" ? "SELLER" : "BUYER");
  const unreadFor = (k) => convs.filter((c) => kindOf(c) === k).reduce((n, c) => n + (c.adminUnread || 0), 0);
  const shown = convs.filter((c) => kindOf(c) === tab);
  const form = forms.find((f) => f._id === formId);

  return (
    <div className="grid h-[calc(100dvh-14rem)] min-h-[28rem] grid-cols-1 overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface md:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] xl:grid-cols-[20rem_minmax(0,1fr)]">
      <aside className={`flex min-h-0 flex-col border-line md:border-r ${activeId ? "hidden md:flex" : "flex"}`}>
        <form onSubmit={search} method="post" className="border-b border-line p-3" role="search">
          <label htmlFor="chat-search" className="sr-only">
            Search conversations
          </label>
          <input id="chat-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tab === "SELLER" ? "Search sellers…" : "Search buyers…"} className={inputClass} />
        </form>
        <div role="tablist" aria-label="Who the chat is with" className="grid grid-cols-3 gap-1 border-b border-line p-2">
          {[
            ["BUYER", "Buyers"],
            ["SELLER", "Sellers"],
            ["FORM", "Contact"],
          ].map(([k, label]) => {
            const n = k === "FORM" ? formsUnread : unreadFor(k);
            return (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={tab === k}
                onClick={() => setTab(k)}
                className={`flex items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-[13px] font-semibold ${tab === k ? "bg-ink text-page" : "text-muted hover:bg-surface-2 hover:text-ink"}`}
              >
                {label}
                {n > 0 && <span className="rounded-full bg-accent-500 px-1.5 text-[11px] leading-5 text-white">{n}</span>}
              </button>
            );
          })}
        </div>
        <p className="flex items-center gap-1.5 px-4 py-2 text-xs text-muted">
          <span className={`h-2 w-2 rounded-full ${connected ? "bg-emerald-500" : "bg-stone-400"}`} aria-hidden="true" />
          {connected ? "Live" : "Connecting…"}
        </p>
        {tab === "FORM" ? (
          forms.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted">No contact form messages.</p>
          ) : (
            <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto">
              {forms.map((f) => (
                <li key={f._id}>
                  <button
                    type="button"
                    onClick={() => {
                      setFormId(f._id);
                      setActiveId(null);
                    }}
                    aria-current={f._id === formId ? "true" : undefined}
                    className={`block w-full px-4 py-3 text-left hover:bg-surface-2 ${f._id === formId ? "bg-surface-2" : ""}`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className={`truncate text-sm ${f.read ? "font-medium" : "font-bold text-ink"}`}>{f.name}</span>
                      <span className="shrink-0 text-xs text-muted">{ago(f.createdAt)}</span>
                    </span>
                    <span className="mt-0.5 flex items-center justify-between gap-2">
                      <span className={`truncate text-xs ${f.read ? "text-muted" : "font-medium text-ink"}`}>{f.message}</span>
                      <span className="shrink-0 rounded-full bg-surface-2 px-1.5 text-[10px] font-semibold text-muted">{f.who === "seller" ? "Seller" : f.who === "buyer" ? "Buyer" : "Visitor"}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )
        ) : shown.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted">No {tab === "SELLER" ? "seller" : "buyer"} conversations yet.</p>
        ) : (
          <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto">
            {shown.map((c) => (
              <li key={c._id}>
                <button
                  type="button"
                  onClick={() => openConv(c._id)}
                  aria-current={c._id === activeId ? "true" : undefined}
                  className={`block w-full px-4 py-3 text-left hover:bg-surface-2 ${c._id === activeId ? "bg-surface-2" : ""}`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className={`truncate text-sm ${c.adminUnread ? "font-bold text-ink" : "font-medium"}`}>{c.buyer?.storeName && kindOf(c) === "SELLER" ? `${c.buyer.storeName} · ${c.buyer.name}` : (c.buyer?.name ?? "Buyer")}</span>
                    <span className="shrink-0 text-xs text-muted">{ago(c.lastMessage?.at)}</span>
                  </span>
                  <span className="mt-0.5 flex items-center justify-between gap-2">
                    <span className={`truncate text-xs ${c.adminUnread ? "font-medium text-ink" : "text-muted"}`}>
                      {typing[c._id] ?? `${c.lastMessage?.role === "ADMIN" ? "You: " : ""}${c.lastMessage?.body ?? ""}`}
                    </span>
                    {c.adminUnread > 0 && (
                      <span className="shrink-0 rounded-full bg-accent-500 px-1.5 text-[11px] font-semibold leading-5 text-white">{c.adminUnread}</span>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>

      <section className={`min-h-0 min-w-0 flex-col ${activeId || (tab === "FORM" && formId) ? "flex" : "hidden md:flex"}`} aria-label="Conversation">
        {tab === "FORM" && form ? (
          <div className="min-h-0 flex-1 overflow-y-auto p-5">
            <button type="button" onClick={() => setFormId(null)} className="mb-3 rounded-lg px-2 py-1 text-sm font-semibold md:hidden" aria-label="Back to messages">
              ←
            </button>
            <p className="text-base font-semibold">
              {form.name}{" "}
              <span className="ml-1 rounded-full bg-surface-2 px-2 py-0.5 align-middle text-[11px] font-semibold text-muted">
                {form.who === "seller" ? `Seller${form.account?.storeName ? ` · ${form.account.storeName}` : ""}` : form.who === "buyer" ? "Buyer" : "Visitor"}
              </span>
            </p>
            <p className="mt-1 text-sm text-muted">
              <a href={`mailto:${form.email}`} className="underline">
                {form.email}
              </a>
              {form.phone && (
                <>
                  {" · "}
                  <a href={whatsappLinkTo(form.phone)} target="_blank" rel="noopener noreferrer" className="underline">
                    {form.phone} (WhatsApp)
                  </a>
                </>
              )}
            </p>
            <p className="mt-4 whitespace-pre-line rounded-2xl bg-surface-2/70 p-4 text-sm">{form.message}</p>
            <div className="mt-4 flex flex-wrap items-start gap-2">
              {form.who === "buyer" || form.who === "seller" ? (
                <ReplyInChat id={form._id} firstName={String(form.name ?? "").split(" ")[0] || "there"} />
              ) : (
                <>
                  <a href={`mailto:${form.email}`} className="inline-flex h-9 items-center rounded-xl bg-plum-900 px-3 text-sm font-semibold text-white hover:bg-plum-800 dark:bg-plum-300 dark:text-plum-950">
                    Reply by email
                  </a>
                  {form.phone && (
                    <a href={whatsappLinkTo(form.phone)} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center rounded-xl border border-line px-3 text-sm font-semibold hover:bg-surface-2">
                      WhatsApp
                    </a>
                  )}
                </>
              )}
              <Link href="/admin/messages" className="inline-flex h-9 items-center rounded-xl px-3 text-sm text-muted hover:bg-surface-2 hover:text-ink">
                Open in Messages
              </Link>
            </div>
          </div>
        ) : active ? (
          <>
            <div className="flex items-center gap-3 border-b border-line px-4 py-3">
              <button type="button" onClick={() => setActiveId(null)} className="rounded-lg px-2 py-1 text-sm font-semibold md:hidden" aria-label="Back to conversations">
                ←
              </button>
              <div className="min-w-0">
                <p className="truncate font-semibold">{active.buyer?.name}</p>
                <p className="truncate text-xs text-muted">
                  {active.buyer?.email}
                  {active.buyer?.storeName ? ` · ${active.buyer.storeName}` : ""}
                </p>
              </div>
              {active.buyer?._id && (
                <Link href={active.kind === "SELLER" ? `/admin/sellers/${active.buyer._id}` : `/admin/members/${active.buyer._id}`} className="ml-auto shrink-0 text-sm font-semibold text-brand-700 hover:underline dark:text-brand-400">
                  Profile
                </Link>
              )}
            </div>
            {!isAdminSession && (
              <p role="alert" className="border-b border-line bg-accent-50 px-4 py-2.5 text-sm text-accent-900 dark:bg-accent-900/30 dark:text-accent-100">
                This browser is now signed in as a buyer, so replies here would be sent as that buyer. Log in as admin again (use a
                private window to test the buyer side).
              </p>
            )}
            <ChatThread messages={messages} mine="ADMIN" typing={typing[active._id]} hasMore={hasMore} onLoadOlder={loadOlder} />
            {error && (
              <p role="alert" className="border-t border-line bg-red-50 px-4 py-2 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-200">
                {error}
              </p>
            )}
            <ChatComposer
              key={active._id}
              onSend={send}
              onSendImage={sendImage}
              onTyping={() => getSocket().emit("chat:typing", { conversationId: active._id })}
              disabled={!connected || !isAdminSession}
              placeholder={`Reply to ${active.buyer?.name?.split(" ")[0] ?? "buyer"}…`}
            />
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center p-8 text-center text-sm text-muted">Choose a conversation to reply.</div>
        )}
      </section>
    </div>
  );
}
