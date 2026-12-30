import { Suspense } from "react";
import Link from "next/link";
import { AdminHeader } from "@/components/admin/AdminUI";
import { requireAdmin } from "@/lib/auth/dal";
import { FLIPBAZ_OWNER, importStats } from "@/lib/admin/product-import";
import ImportSection from "./ImportSection";

export const metadata = { title: "Add products from a sheet · Admin" };

async function Import() {
  await requireAdmin();
  const stats = await importStats(FLIPBAZ_OWNER);
  return <ImportSection owner={FLIPBAZ_OWNER} stats={stats} />;
}

export default function ImportProductsPage() {
  return (
    <>
      <Link href="/admin/products" className="text-sm font-semibold text-brand-700 hover:underline dark:text-brand-400">
        ← Products
      </Link>
      <div className="mt-3">
        <AdminHeader title="Add products from a sheet" description="For Flip Baz's own products: we ship their orders. For a seller's sheet, open Sellers and choose Import products." />
        <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface-2" />}>
          <Import />
        </Suspense>
      </div>
    </>
  );
}
