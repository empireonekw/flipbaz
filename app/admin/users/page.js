import { Suspense } from "react";
import Link from "next/link";
import Form from "next/form";
import { AdminHeader, EmptyState, Pagination, one, withQuery } from "@/components/admin/AdminUI";
import UsersTabs from "@/components/admin/UsersTabs";
import InlineAction from "@/components/admin/InlineAction";
import { buttonClass } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/Field";
import { requireAdmin } from "@/lib/auth/dal";
import { listUsers } from "@/lib/admin/users";
import { formatDate } from "@/lib/format";
import { deleteUserAction, setUserBlockedAction } from "./actions";

export const metadata = { title: "Users · Admin" };

/** Role badge text + colours, and where each role's details live. */
const ROLE = {
  BUYER: { label: "Buyer", cls: "bg-brand-100 text-brand-800 dark:bg-brand-950 dark:text-brand-300", href: (id) => `/admin/members/${id}` },
  SELLER: { label: "Seller", cls: "bg-accent-100 text-accent-800 dark:bg-accent-900/40 dark:text-accent-200", href: (id) => `/admin/sellers/${id}` },
  ADMIN: { label: "Admin", cls: "bg-ink text-page", href: null },
};

async function UsersList({ searchParams }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const q = one(sp.q) ?? "";
  const admins = one(sp.role) === "admin";
  const { items, total, page, pages } = await listUsers({ q, role: admins ? "ADMIN" : undefined, page: one(sp.page) });

  return (
    <>
      <UsersTabs active={admins ? "admins" : "all"} />
      <Form action="/admin/users" role="search" className="mb-4 flex gap-2 sm:max-w-lg">
        {admins && <input type="hidden" name="role" value="admin" />}
        <label htmlFor="au-q" className="sr-only">
          Search users
        </label>
        <input id="au-q" name="q" type="search" defaultValue={q} placeholder="Name, email, phone, city or shop" className={inputClass} />
        <button type="submit" className={buttonClass({ variant: "outline" })}>
          Search
        </button>
      </Form>
      <p className="text-sm text-muted">
        {total} {admins ? (total === 1 ? "admin" : "admins") : total === 1 ? "user" : "users"}
      </p>

      {items.length === 0 ? (
        <div className="mt-3">
          <EmptyState>No users found.</EmptyState>
        </div>
      ) : (
        <div className="mt-3 overflow-x-auto rounded-[var(--radius-card)] border border-line bg-surface">
          <table className="w-full min-w-[52rem] text-left text-sm">
            <thead className="border-b border-line bg-surface-2/60 text-muted">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">
                  User
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Type
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Phone / city
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Joined
                </th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((u) => {
                const role = ROLE[u.role] ?? ROLE.BUYER;
                return (
                  <tr key={u._id} className={u.isActive === false ? "bg-red-50/50 dark:bg-red-950/20" : ""}>
                    <td className="px-4 py-3">
                      {role.href ? (
                        <Link href={role.href(u._id)} className="font-semibold text-brand-700 hover:underline dark:text-brand-400">
                          {u.name}
                        </Link>
                      ) : (
                        <span className="font-semibold">{u.name}</span>
                      )}
                      <span className="block text-xs text-muted">{u.email}</span>
                      {u.role === "SELLER" && u.storeName && <span className="block text-xs text-muted">Shop: {u.storeName}</span>}
                      {u.isActive === false && <span className="text-xs font-semibold text-red-600 dark:text-red-400">Blocked</span>}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${role.cls}`}>{role.label}</span>
                    </td>
                    <td className="px-4 py-3">
                      {u.phone ?? "—"}
                      <span className="block text-xs text-muted">{u.city}</span>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted">{formatDate(u.createdAt)}</td>
                    <td className="px-4 py-3">
                      {u.role === "ADMIN" || u._id === me.id ? (
                        <span className="block text-right text-xs text-muted">—</span>
                      ) : (
                        <div className="flex flex-wrap items-start justify-end gap-2">
                          {u.isActive === false ? (
                            <InlineAction action={setUserBlockedAction} fields={{ userId: u._id, blocked: "false" }} label="Unblock" />
                          ) : (
                            <InlineAction
                              action={setUserBlockedAction}
                              fields={{ userId: u._id, blocked: "true" }}
                              label="Block"
                              confirm={u.role === "SELLER" ? "Block + hide products?" : "Block?"}
                            />
                          )}
                          <InlineAction
                            action={deleteUserAction}
                            fields={{ userId: u._id }}
                            label="Delete"
                            variant="danger"
                            confirm="Delete forever?"
                          />
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={page} pages={pages} hrefFor={(n) => withQuery("/admin/users", { role: admins ? "admin" : undefined, q, page: n })} />
    </>
  );
}

/** Admin → Users: every account, with tabs for Buyers, Sellers and Admins. */
export default function AdminUsersPage({ searchParams }) {
  return (
    <>
      <AdminHeader title="Users" description="Everyone with a Flip Baz account. Open Buyers or Sellers for their memberships, checks and actions." />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-[var(--radius-card)] bg-surface-2" />}>
        <UsersList searchParams={searchParams} />
      </Suspense>
    </>
  );
}
