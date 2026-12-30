import { adminCard } from "@/components/admin/AdminUI";
import { Category } from "@/lib/models";
import { connectDB } from "@/lib/db";
import { getDollarRates, getUsdRate } from "@/lib/settings";
import SheetImport from "./SheetImport";

/**
 * The sheet import form with its help box. Used for Flip Baz's own products
 * and on each seller's import page. Admin pages only.
 * @param {{ owner: string, stats: Object }} props  owner: "flipbaz" or a seller's id; stats: `importStats(owner)`
 */
export default async function ImportSection({ owner, stats }) {
  await connectDB();
  const [cats, rate, dollarRates] = await Promise.all([Category.find().sort({ name: 1 }).select("name").lean(), getUsdRate(), getDollarRates()]);
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_19rem]">
      <section className={adminCard}>
        <SheetImport owner={owner} categories={cats.map((c) => ({ _id: String(c._id), name: c.name }))} waiting={stats.waiting} failed={stats.failed + stats.incomplete} reasons={stats.reasons} rate={rate} dollarRates={dollarRates} />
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
        <p className="mt-3 text-muted">Each row becomes one product (e.g. one size). New products stay hidden until their photos download, then buyers see them at once.</p>
      </aside>
    </div>
  );
}
