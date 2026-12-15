import { Suspense } from "react";
import Link from "next/link";
import { AdminHeader, adminCard } from "@/components/admin/AdminUI";
import { requireAdmin } from "@/lib/auth/dal";
import { MAX_DROP_IMAGES } from "@/lib/admin/dropship";
import DropProductForm from "../DropProductForm";

export const metadata = { title: "Add product · Instagram Dropshipping" };

async function NewDrop() {
  await requireAdmin();
  return (
    <div className={adminCard}>
      <DropProductForm maxImages={MAX_DROP_IMAGES} />
    </div>
  );
}

export default function NewDropPage() {
  return (
    <>
      <Link href="/admin/dropshipping" className="text-sm font-semibold text-plum-700 hover:underline dark:text-plum-300">
        ← Instagram Dropshipping
      </Link>
      <div className="mt-3">
        <AdminHeader title="Add product" />
        <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface-2" />}>
          <NewDrop />
        </Suspense>
      </div>
    </>
  );
}
