import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminHeader, adminCard } from "@/components/admin/AdminUI";
import { requireAdmin } from "@/lib/auth/dal";
import { connectDB } from "@/lib/db";
import { Category, User } from "@/lib/models";
import { sellerImportStats } from "@/lib/admin/seller-import";
import { getDollarRates, getUsdRate } from "@/lib/settings";
import SellerImportForm from "./SellerImportForm";

export const metadata = { title: "Import products · Sellers · Admin" };

async function Import({ params }) {
  await requireAdmin();
  const { id } = await params;
  if (!/^[a-f0-9]{24}$/i.test(id)) notFound();
  await connectDB();
  const seller = await User.findOne({ _id: id, role: "SELLER" }).select("name storeName email").lean();
  if (!seller) notFound();
  const [cats, stats, rate, dollarRates] = await Promise.all([Category.find().sort({ name: 1 }).select("name").lean(), sellerImportStats(id), getUsdRate(), getDollarRates()]);

  return (
    <>
      <AdminHeader
        title={`Import products for ${seller.storeName || seller.name}`}
        description={`${stats.total} product${stats.total === 1 ? "" : "s"} (${stats.live} live). Imported products belong to this seller: their orders go to them to ship.`}
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_19rem]">
        <section className={adminCard}>
          <SellerImportForm sellerId={id} categories={cats.map((c) => ({ _id: String(c._id), name: c.name }))} waiting={stats.waiting} failed={stats.failed + stats.incomplete} reasons={stats.reasons} rate={rate} dollarRates={dollarRates} />
        </section>
        <aside className={`${adminCard} h-fit text-sm`}>
          <h2 className="font-semibold">What the sheet needs</h2>
          <ul className="mt-2 space-y-1.5 text-muted">
            <li><strong className="text-ink">Product Title</strong> and <strong className="text-ink">Price</strong> columns (required).</li>
            <li><strong className="text-ink">SKU</strong>: re-importing the same SKU updates that product.</li>
            <li>Also read: Description, Bullet Points, Size option, Actual Size, Material, Primary Color, SKU Active (“No” rows are skipped).</li>
            <li>Photo links in a row: Google Drive or Dropbox (a photo or a whole folder), or direct image links. Up to 8 photos per product. “Product URL” links are ignored.</li>
            <li>Prices in £, €, $ or Rs. Name the currency in the heading, like “Price (£)”.</li>
          </ul>
          <p className="mt-3 text-muted">Each row becomes one product (e.g. one rug size). New products are approved at once but stay hidden until their photos download.</p>
        </aside>
      </div>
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
