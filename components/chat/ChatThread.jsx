"use client";

import { useEffect, useRef } from "react";

const timeFmt = new Intl.DateTimeFormat("en-GB", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Karachi" });
const dayFmt = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Karachi" });
const GROUP_GAP_MS = 5 * 60 * 1000;

/** "Ayesha Khan" → "AK"; the Flip Baz team shows "FB". */
function initials(m) {
  if (m.role === "ADMIN") return "FB";
  const parts = String(m.senderName ?? "?").trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "?") + (parts[1]?.[0] ?? "")).toUpperCase();
}

function Avatar({ m }) {
  const team = m.role === "ADMIN";
  return (
    <span
      aria-hidden="true"
      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
        team ? "bg-brand-600 text-white" : "bg-plum-100 text-plum-800 dark:bg-plum-900/60 dark:text-plum-200"
      }`}
    >
      {initials(m)}
    </span>
  );
}

/**
 * Conversation view shared by the buyer widget and the admin inbox, laid out
 * like a messaging app: your messages on the right (teal), the other side's on
 * the left with their avatar and name. Consecutive messages from the same
 * person within a few minutes are grouped. Text only, never HTML.
 *
 * @param {{ messages: Object[], mine: "BUYER"|"ADMIN", typing?: string | null, empty?: React.ReactNode, onLoadOlder?: () => void, hasMore?: boolean }} props
 */
export default function ChatThread({ messages, mine, typing, empty, onLoadOlder, hasMore }) {
  const endRef = useRef(null);
  const lastId = messages.at(-1)?._id;

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [lastId, typing]);

  const items = messages.map((m, i) => {
    const prev = messages[i - 1];
    const next = messages[i + 1];
    const t = new Date(m.createdAt).getTime();
    const day = dayFmt.format(new Date(m.createdAt));
    const newDay = !prev || dayFmt.format(new Date(prev.createdAt)) !== day;
    const first = newDay || !prev || prev.role !== m.role || t - new Date(prev.createdAt).getTime() > GROUP_GAP_MS;
    const last =
      !next || next.role !== m.role || new Date(next.createdAt).getTime() - t > GROUP_GAP_MS || dayFmt.format(new Date(next.createdAt)) !== day;
    return { m, day, newDay, first, last, own: m.role === mine };
  });

  return (
    <div className="flex-1 overflow-y-auto bg-surface-2/40 px-3 py-4 sm:px-4" aria-live="polite" aria-relevant="additions">
      {hasMore && (
        <div className="mb-3 text-center">
          <button type="button" onClick={onLoadOlder} className="rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-muted hover:text-ink">
            Load earlier messages
          </button>
        </div>
      )}
      {messages.length === 0 && empty}

      {items.map(({ m, day, newDay, first, last, own }) => (
        <div key={m._id} className={first && !newDay ? "mt-4" : "mt-0.5"}>
          {newDay && (
            <div className="my-4 flex justify-center">
              <span className="rounded-full bg-surface px-3 py-1 text-[11px] font-medium text-muted shadow-xs ring-1 ring-line">{day}</span>
            </div>
          )}

          <div className={`flex items-end gap-2 ${own ? "justify-end" : "justify-start"}`}>
            {/* Avatar column keeps the other side's bubbles aligned; shown on the last of a group. */}
            {!own && (last ? <Avatar m={m} /> : <span className="w-8 shrink-0" aria-hidden="true" />)}

            <div className={`flex max-w-[78%] flex-col ${own ? "items-end" : "items-start"}`}>
              {!own && first && <p className="mb-1 ml-1 text-[11px] font-medium text-muted">{m.senderName}</p>}
              <div
                className={`whitespace-pre-wrap break-words text-[14px] leading-relaxed shadow-xs ${m.image ? "p-1" : "px-3.5 py-2"} ${
                  own
                    ? `bg-brand-600 text-white ${last ? "rounded-2xl rounded-br-md" : "rounded-2xl"}`
                    : `bg-surface text-ink ring-1 ring-line ${last ? "rounded-2xl rounded-bl-md" : "rounded-2xl"}`
                }`}
              >
                <span className="sr-only">{own ? "You" : m.senderName}: </span>
                {m.image && (
                  <a href={m.image} target="_blank" rel="noopener" className="block overflow-hidden rounded-xl" title="Open full size">
                    {/* eslint-disable-next-line @next/next/no-img-element -- private upload served by /uploads */}
                    <img src={m.image} alt={m.body ? `Photo: ${m.body}` : "Photo"} loading="lazy" className="max-h-72 w-auto max-w-full bg-surface-2 object-contain sm:max-w-64" />
                  </a>
                )}
                {m.body && <span className={m.image ? "block px-2.5 pb-1.5 pt-1.5" : undefined}>{m.body}</span>}
              </div>
              {last && (
                <p className={`mt-1 text-[10.5px] text-muted ${own ? "mr-1" : "ml-1"}`}>
                  <time dateTime={m.createdAt}>{timeFmt.format(new Date(m.createdAt))}</time>
                  {own && <span> · Sent</span>}
                </p>
              )}
            </div>
          </div>
        </div>
      ))}

      {typing && (
        <div className="mt-4 flex items-end gap-2" role="status">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-2 text-muted" aria-hidden="true">
            …
          </span>
          <div className="rounded-2xl rounded-bl-md bg-surface px-4 py-3 shadow-xs ring-1 ring-line">
            <span className="sr-only">{typing}</span>
            <span className="flex gap-1" aria-hidden="true">
              {[0, 150, 300].map((d) => (
                <span key={d} className="h-1.5 w-1.5 rounded-full bg-muted motion-safe:animate-bounce" style={{ animationDelay: `${d}ms` }} />
              ))}
            </span>
          </div>
        </div>
      )}
      <div ref={endRef} />
    </div>
  );
}
