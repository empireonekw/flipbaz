import { Suspense } from "react";
import Link from "next/link";
import { AdminHeader, adminCard } from "@/components/admin/AdminUI";
import { requireAdmin } from "@/lib/auth/dal";
import ImportForm from "./ImportForm";

export const metadata = { title: "Import · Instagram Dropshipping" };

async function Import() {
  await requireAdmin();
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <section className={adminCard}>
        <ImportForm />
      </section>
      <aside className={`${adminCard} h-fit text-sm`}>
        <h2 className="font-semibold">Sheet format</h2>
        <p className="mt-2 text-muted">The first row holds the column names. Columns can be in any order; others are ignored.</p>
        <ul className="mt-3 space-y-1.5">
          <li><strong>Product Name</strong> (required)</li>
          <li><strong>Price</strong> (required)</li>
          <li><strong>Code</strong>: re-importing the same code updates that product</li>
          <li>Brand, Compare Price, Size, Description</li>
          <li><strong>Image</strong>: photo links (Google Drive share links work); several links can be separated by commas</li>
        </ul>
        <p className="mt-3 text-muted">Products are added first; their photos download afterwards with “Fetch photos”.</p>
      </aside>
    </div>
  );
}

export default function ImportPage() {
  return (
    <>
      <Link href="/admin/dropshipping" className="text-sm font-semibold text-plum-700 hover:underline dark:text-plum-300">
        ← Instagram Dropshipping
      </Link>
      <div className="mt-3">
        <AdminHeader title="Import products" description="From a Google Sheets link or a CSV file." />
        <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface-2" />}>
          <Import />
        </Suspense>
      </div>
    </>
  );
}
