import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminHeader } from "@/components/admin/AdminUI";
import { requireAdmin } from "@/lib/auth/dal";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models";
import { importStats } from "@/lib/admin/product-import";
import ImportSection from "../../../products/import/ImportSection";

export const metadata = { title: "Import products · Sellers · Admin" };

async function Import({ params }) {
  await requireAdmin();
  const { id } = await params;
  if (!/^[a-f0-9]{24}$/i.test(id)) notFound();
  await connectDB();
  const seller = await User.findOne({ _id: id, role: "SELLER" }).select("name storeName email").lean();
  if (!seller) notFound();
  const stats = await importStats(id);

  return (
    <>
      <AdminHeader
        title={`Import products for ${seller.storeName || seller.name}`}
        description={`${stats.total} product${stats.total === 1 ? "" : "s"} (${stats.live} live). Imported products belong to this seller: their orders go to them to ship.`}
      />
      <ImportSection owner={id} stats={stats} />
    </>
  );
}

export default function SellerImportPage({ params }) {
  return (
    <>
      <Link href="/admin/sellers" className="text-sm font-semibold text-plum-700 hover:underline dark:text-plum-300">
        ← Sellers
      </Link>
      <div className="mt-3">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface-2" />}>
          <Import params={params} />
        </Suspense>
      </div>
    </>
  );
}
