import { AdminHeader, adminCard } from "@/components/admin/AdminUI";
import ShellIcon from "@/components/dashboard/shell/icons";
import { requireAdmin } from "@/lib/auth/dal";

export const metadata = { title: "Instagram Dropshipping · Admin" };

/**
 * Admin → Dropshipping (Instagram dropshipping). Placeholder for now: the
 * section exists in the menu; its tools come later.
 */
export default async function AdminDropshippingPage() {
  await requireAdmin();
  return (
    <>
      <AdminHeader title="Instagram Dropshipping" description="Sell our products on Instagram without holding stock." />
      <section className={`${adminCard} flex flex-col items-center px-6 py-16 text-center`}>
        <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-plum-50 text-plum-900 dark:bg-plum-900 dark:text-plum-200">
          <ShellIcon name="truck" className="h-7 w-7" />
        </span>
        <h2 className="mt-5 text-2xl font-semibold tracking-tight">Start Instagram dropshipping now</h2>
        <p className="mt-2 max-w-md text-sm text-muted">This section is being set up. Dropshipping tools will appear here soon.</p>
      </section>
    </>
  );
}
