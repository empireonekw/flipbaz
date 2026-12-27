import Link from "next/link";
import ProductGallery from "./ProductGallery";
import ProductCard from "./ProductCard";
import SellerProductCard from "./SellerProductCard";
import ProductOrderBox from "./ProductOrderBox";
import { CopyText, ExpandableText } from "./ProductDetailBits";
import { buildListingText } from "@/lib/listing";
import { formatPKR } from "@/lib/format";
import { SERVICE_CHARGE } from "@/lib/pricing";
import { HOME_COUNTRY, SHIPPING_ZONES, countriesFor, estimateShippingFee, shipsOnlyTo } from "@/lib/shipping";

/** "7–9 Dec" (or "30 Dec – 2 Jan") for a range of days from today, Pakistan time. */
function dayRange(fromDays, toDays) {
  const fmt = (d, withMonth) => new Intl.DateTimeFormat("en-GB", { day: "numeric", ...(withMonth ? { month: "short" } : {}), timeZone: "Asia/Karachi" }).format(d);
  const a = new Date(Date.now() + fromDays * 864e5);
  const b = new Date(Date.now() + toDays * 864e5);
  const sameMonth = fmt(a, true).split(" ")[1] === fmt(b, true).split(" ")[1];
  return sameMonth ? `${fmt(a)}–${fmt(b, true)}` : `${fmt(a, true)} – ${fmt(b, true)}`;
}

/** Collapsible section with a chevron (open by default). */
function Section({ title, children, open = true }) {
  return (
    <details open={open} className="group border-t border-line py-5">
      <summary className="flex cursor-pointer list-none items-center justify-between text-lg font-medium [&::-webkit-details-marker]:hidden">
        {title}
        <svg viewBox="0 0 20 20" className="h-5 w-5 text-muted transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="m5 12.5 5-5 5 5" />
        </svg>
      </summary>
      <div className="mt-4">{children}</div>
    </details>
  );
}

const Row = ({ icon, children }) => (
  <li className="flex items-start gap-3">
    <svg viewBox="0 0 20 20" className="mt-0.5 h-5 w-5 shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={icon} />
    </svg>
    <span>{children}</span>
  </li>
);

const ICON = {
  box: "M17 6.5 10 3 3 6.5m14 0L10 10m7-3.5v7L10 17m0-7L3 6.5M10 10v7M3 6.5v7L10 17",
  ruler: "M3 13.5 13.5 3 17 6.5 6.5 17zM6 10.5l1.5 1.5M8.5 8l1.5 1.5M11 5.5l1.5 1.5",
  scale: "M10 3v14M5 17h10M4 7h12M4 7l-2 5a2.5 2.5 0 0 0 4 0L4 7Zm12 0-2 5a2.5 2.5 0 0 0 4 0l-2-5Z",
  tag: "M3 10V4a1 1 0 0 1 1-1h6l7 7-7 7-7-7Zm4-3.5h.01",
  palette: "M10 3a7 7 0 1 0 0 14c1 0 1.5-.8 1-1.6-.6-1 .1-2.4 1.3-2.4H14a3 3 0 0 0 3-3c0-3.9-3.1-7-7-7ZM6.5 9.5h.01M8.5 6.5h.01M12 6.5h.01",
  calendar: "M4 5h12v12H4zM4 8.5h12M7.5 3v3M12.5 3v3",
  clock: "M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm0-10.5V10l2.5 1.5",
  wallet: "M3.5 6h12a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5h-12zM3.5 6 13 3v3M13.5 11.5h1",
  pin: "M10 17s5-4.4 5-8.5A5 5 0 0 0 5 8.5C5 12.6 10 17 10 17Zm0-6.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  globe: "M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM3 10h14M10 3c2 2.2 2.8 4.6 2.8 7S12 14.8 10 17c-2-2.2-2.8-4.6-2.8-7S8 5.2 10 3Z",
};

/**
 * Members' product page, shared by the public /catalog/[slug] and the buyer
 * app's /dashboard/catalog/[slug]: gallery on the left; price per unit,
 * quantity and the order box on the right; then item details and delivery.
 * Non-members never get here (they see LockedProduct).
 *
 * @param {Object} props
 * @param {Object} props.product        member product (from lib/catalog)
 * @param {Record<string, number>} props.fees  normal shipping price per zone
 * @param {Object[]} props.related
 * @param {import("@/lib/membership").MemberAccess} props.access
 * @param {boolean} [props.app]         inside the buyer app
 * @param {Set<string>} [props.saved]   buyer's saved product ids (app only)
 */
export default function ProductDetailView({ product, related, access, app = false, saved, usdRate = 0, fees }) {
  const base = app ? "/dashboard/catalog" : "/catalog";
  const mode = access.isAdmin ? "admin" : app ? "buyer" : "public";
  const buyerView = mode === "buyer";
  const abroad = Object.entries(SHIPPING_ZONES).filter(([k]) => k !== "PK");
  const abroadFrom = Math.min(...abroad.map(([k]) => fees[k]));
  const onlyTo = shipsOnlyTo(product.ship);
  const home = countriesFor(product.ship).includes(HOME_COUNTRY);
  const shippingFee = estimateShippingFee(product.ship, fees);
  const shipsFrom = product.ship?.shipsFrom;
  const ownFee = product.ship?.shippingFee != null; // one price, wherever it goes
  const days = product.processingDays ?? 3;
  const highlights = [
    product.material && { icon: ICON.box, text: `Materials: ${product.material}` },
    product.dimensions && { icon: ICON.ruler, text: `Dimensions: ${product.dimensions}` },
    product.weightKg && { icon: ICON.scale, text: `Weight: ${product.weightKg} kg` },
    product.sizes?.length && { icon: ICON.tag, text: `Sizes: ${product.sizes.join(", ")}` },
    product.colors?.length && { icon: ICON.palette, text: `Colours: ${product.colors.join(", ")}` },
  ].filter(Boolean);

  return (
    <>
      <Link href={base} className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M16 10H4m5-5-5 5 5 5" />
        </svg>
        Back to inventory
      </Link>
      <nav aria-label="Breadcrumb" className="mb-6 text-sm text-muted">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link href={base} className="hover:text-ink hover:underline">
              Inventory
            </Link>
          </li>
          {product.category && (
            <>
              <li aria-hidden="true">/</li>
              <li>
                <Link href={`${base}?category=${product.category.slug}`} className="hover:text-ink hover:underline">
                  {product.category.name}
                </Link>
              </li>
            </>
          )}
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="line-clamp-1 text-ink">
            {product.title}
          </li>
        </ol>
      </nav>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.25fr_1fr] lg:gap-12">
        <ProductGallery images={product.images} title={product.title} />

        <div>
          <ProductOrderBox
            product={{ _id: product._id, slug: product.slug, title: product.title, costPrice: product.costPrice, processingDays: days }}
            shippingFee={shippingFee}
            onlyTo={onlyTo}
            shipsFrom={shipsFrom}
            ownFee={ownFee}
            usdRate={usdRate}
            abroadFrom={abroadFrom}
            mode={mode}
            saved={saved?.has(product._id) ?? false}
            listingText={buildListingText(product)}
            editHref={mode === "admin" ? `/admin/products/${product._id}` : undefined}
          />

          <div className="mt-8">
            <Section title="Item details">
              {highlights.length > 0 && (
                <>
                  <h2 className="font-medium">Highlights</h2>
                  <ul className="mt-3 space-y-3 text-[15px]">
                    {highlights.map((h) => (
                      <Row key={h.text} icon={h.icon}>
                        {h.text}
                      </Row>
                    ))}
                  </ul>
                </>
              )}
              <p className="mt-5 flex items-center gap-2 text-sm text-muted">
                Listing SKU <span className="font-mono text-[15px] font-semibold tracking-wide text-ink">{product.sku}</span>
                <CopyText value={product.sku} label="Copy SKU" />
              </p>
              <div className="mt-5">
                <ExpandableText text={product.description} />
              </div>
            </Section>

            <Section title="Delivery and policies">
              <ul className="space-y-3.5 text-[15px]">
                {home && !shipsFrom && (
                  <Row icon={ICON.calendar}>
                    Order today to get by <strong className="font-semibold underline decoration-dotted underline-offset-4">{dayRange(days + 2, days + 6)}</strong>
                    <span className="text-sm text-muted"> (within Pakistan)</span>
                  </Row>
                )}
                <Row icon={ICON.clock}>
                  Dispatched by <strong className="font-semibold">{dayRange(days, days + 2)}</strong>
                </Row>
                <Row icon={ICON.wallet}>
                  Shipping: {ownFee ? shippingFee ? `${formatPKR(shippingFee)} per order` : "free" : onlyTo ? `from ${formatPKR(shippingFee)} per order` : `${formatPKR(shippingFee)} per order in Pakistan, from ${formatPKR(abroadFrom)} abroad`}. Service charge: {formatPKR(SERVICE_CHARGE)} per order
                </Row>
                {product.seller?.storeName && shipsFrom && <Row icon={ICON.pin}>Sent from: {shipsFrom}</Row>}
                {product.seller?.storeName ? (
                  <Row icon={ICON.pin}>
                    Sold and shipped by <strong className="font-semibold">{product.seller.storeName}</strong>
                    {product.seller.city ? `, ${product.seller.city}` : ""}
                  </Row>
                ) : (
                  <Row icon={ICON.pin}>Sent from: {shipsFrom || "Bahawalpur, Pakistan"}</Row>
                )}
                <Row icon={ICON.globe}>{onlyTo ? <strong className="font-semibold">Ships only to {onlyTo}</strong> : `Ships to: Pakistan, ${abroad.map(([, z]) => z.label).join(", ")}`}</Row>
              </ul>
              <p className="mt-4 text-sm text-muted">
                Every item is inspected before it ships. Faulty on arrival? Tell us within 3 days with photos.{" "}
                <Link href="/refund-policy" className="underline underline-offset-2 hover:text-ink">
                  Refund policy
                </Link>
              </p>
            </Section>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section aria-labelledby="related-heading" className="mt-14">
          <h2 id="related-heading" className="text-xl font-semibold tracking-tight">
            More from {product.category?.name ?? "this category"}
          </h2>
          <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4">
            {related.map((p) =>
              buyerView ? (
                <SellerProductCard key={p._id} product={p} isMember={access.isMember} state={access.state} saved={saved?.has(p._id) ?? false} />
              ) : (
                <ProductCard key={p._id} product={p} isMember={access.isMember} state={access.state} />
              )
            )}
          </div>
        </section>
      )}
    </>
  );
}
