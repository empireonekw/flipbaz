"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { replyInChatAction } from "./actions";

/**
 * Reply box on a contact message from a buyer or seller: the answer goes into
 * their support chat (live, with a "Support replied" alert).
 * @param {{ id: string, firstName: string }} props
 */
export default function ReplyInChat({ id, firstName }) {
  const [state, formAction, pending] = useActionState(replyInChatAction, {});
  const [open, setOpen] = useState(false);

  if (!open && !state.ok) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="h-9 rounded-xl bg-plum-900 px-3 text-sm font-semibold text-white hover:bg-plum-800 dark:bg-plum-300 dark:text-plum-950">
        Reply in chat
      </button>
    );
  }
  if (state.ok) {
    return (
      <p role="status" className="flex flex-wrap items-center gap-2 text-sm font-medium text-plum-700 dark:text-plum-300">
        {state.ok}
        <Link href="/admin/chats" className="underline underline-offset-2">
          Open chats
        </Link>
      </p>
    );
  }
  return (
    <form action={formAction} className="w-full space-y-2">
      <input type="hidden" name="id" value={id} />
      <label htmlFor={`reply-${id}`} className="sr-only">
        Reply to {firstName} in chat
      </label>
      <textarea
        id={`reply-${id}`}
        name="text"
        rows={3}
        maxLength={2000}
        required
        autoFocus
        placeholder={`Hi ${firstName}, …`}
        className="w-full rounded-xl border border-line bg-page px-3 py-2 text-sm focus:border-plum-500 focus:outline-none focus:ring-4 focus:ring-plum-500/15"
      />
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={pending} className="h-9 rounded-xl bg-plum-900 px-4 text-sm font-semibold text-white hover:bg-plum-800 disabled:opacity-50 dark:bg-plum-300 dark:text-plum-950">
          {pending ? "Sending…" : "Send in chat"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="h-9 rounded-xl px-3 text-sm text-muted hover:bg-surface-2 hover:text-ink">
          Cancel
        </button>
        {state.error && (
          <span role="alert" className="text-sm text-red-600 dark:text-red-400">
            {state.error}
          </span>
        )}
      </div>
    </form>
  );
}
