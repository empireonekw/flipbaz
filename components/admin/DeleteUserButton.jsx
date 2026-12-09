"use client";

import { useActionState, useId, useState } from "react";
import SubmitButton from "@/components/ui/SubmitButton";
import { inputClass } from "@/components/ui/Field";
import { deleteUserAction } from "@/app/admin/users/actions";

/** "3 orders, 1 payment and a membership" */
function historyText({ orders = 0, payments = 0, memberships = 0 } = {}) {
  const parts = [];
  if (orders) parts.push(`${orders} order${orders === 1 ? "" : "s"}`);
  if (payments) parts.push(`${payments} payment${payments === 1 ? "" : "s"}`);
  if (memberships) parts.push(memberships === 1 ? "a membership" : `${memberships} memberships`);
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0] ?? "records";
}

const dangerLink = "h-9 rounded-xl px-3 text-sm font-semibold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40";
const plainButton = "h-9 rounded-xl border border-line px-3 text-sm font-semibold";

/**
 * Delete button for Admin → Users. First asks "Delete forever?". If the account
 * has its own orders, payments or membership, the server answers with the
 * counts and the admin must type their own password to delete it all.
 * @param {{ userId: string, name: string }} props
 */
export default function DeleteUserButton({ userId, name }) {
  const [state, formAction] = useActionState(deleteUserAction, {});
  const [asking, setAsking] = useState(false);
  // Closing the password box hides this reply until the next one comes back.
  const [closed, setClosed] = useState(null);
  const passwordId = useId();

  const needsPassword = state.needsPassword && closed !== state;

  if (needsPassword) {
    return (
      <form action={formAction} className="w-full max-w-xs space-y-2 rounded-xl border border-red-300 bg-red-50/60 p-3 text-left dark:border-red-900 dark:bg-red-950/30">
        <input type="hidden" name="userId" value={userId} />
        <p className="text-sm">
          <span className="font-semibold">{name}</span> has {historyText(state.history)}. Deleting removes those too, for good.
        </p>
        <label htmlFor={passwordId} className="block text-xs font-semibold">
          Your admin password
        </label>
        <input
          id={passwordId}
          name="password"
          type="password"
          autoComplete="current-password"
          required
          autoFocus
          className={inputClass}
          aria-invalid={state.error ? true : undefined}
        />
        {state.error && (
          <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
            {state.error}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <SubmitButton size="sm" variant="danger" pendingText="Deleting…">
            Delete everything
          </SubmitButton>
          <button
            type="button"
            onClick={() => {
              setClosed(state);
              setAsking(false);
            }}
            className={plainButton}
          >
            Cancel
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="inline-flex flex-col items-end gap-1">
      {asking ? (
        <form action={formAction} className="inline-flex flex-wrap items-center gap-2">
          <input type="hidden" name="userId" value={userId} />
          <span className="text-sm font-medium">Delete forever?</span>
          <SubmitButton size="sm" variant="danger" pendingText="…">
            Yes
          </SubmitButton>
          <button type="button" onClick={() => setAsking(false)} className={plainButton}>
            No
          </button>
        </form>
      ) : (
        <button type="button" onClick={() => setAsking(true)} className={dangerLink}>
          Delete
        </button>
      )}
      {state.error && !state.needsPassword && (
        <p role="alert" className="max-w-xs text-right text-xs font-medium text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}
    </div>
  );
}
