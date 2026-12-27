"use client";

import { useState } from "react";
import Link from "next/link";
import SaveButton from "./SaveButton";
import CopyListingButton from "./CopyListingButton";
import { CurrencySwitch, Money } from "./Money";
import { SERVICE_CHARGE } from "@/lib/pricing";

const pill = "inline-flex h-12 w-full items-center justify-center gap-2 rounded-full border border-line bg-surface px-5 text-[15px] font-medium transition-colors hover:bg-surface-2";

/**
 * Members' buy box on a product page: price per unit, quantity, an estimated
 * total (items + shipping within Pakistan), then "Add to order", the listing
 * pack download and "Mark as listed". Prices here are what the buyer pays us.
 *
 * @param {Object} props
 * @param {{ _id: string, slug: string, title: string, costPrice: number, processingDays: number }} props.product
 * @param {number} props.shippingFee     shipping per order used in the estimate (Pakistan, or the cheapest allowed country)
 * @param {string|null} [props.onlyTo]   countries, when the product ships only to some
 * @param {string} [props.shipsFrom]     set when it isn't sent from our workshop
 * @param {boolean} [props.ownFee]       the category has its own shipping price
 * @param {number} props.abroadFrom      cheapest international shipping per order
 * @param {"buyer"|"admin"|"public"} props.mode  buyer app, admin preview, or public page
 * @param {boolean} [props.saved]
 * @param {string} props.listingText     ready-to-paste listing text
 * @param {string} [props.editHref]      admin: link to edit the product
 */
export default function ProductOrderBox({ product, shippingFee, abroadFrom, onlyTo = null, shipsFrom, ownFee = false, mode, saved = false, listingText, editHref, usdRate = 0 }) {
  const [qty, setQty] = useState(1);
  const [open, setOpen] = useState(false);
  const [shared, setShared] = useState(false);
  const items = product.costPrice * qty;
  const total = items + SERVICE_CHARGE + shippingFee;

  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: product.title, url });
      else {
        await navigator.clipboard.writeText(url);
        setShared(true);
        setTimeout(() => setShared(false), 2000);
      }
    } catch {
      // Share sheet closed: nothing to do.
    }
  }

  return (
    <div className="@container">
      {usdRate > 0 && <CurrencySwitch rate={usdRate} className="mb-3" />}
      <p>
        <span className="text-4xl font-semibold tracking-tight tabular-nums"><Money pkr={product.costPrice} /></span>
        <span className="text-base text-muted"> / unit</span>
      </p>
      <div className="mt-2 flex items-start justify-between gap-4">
        <h1 className="text-xl leading-snug text-ink">{product.title}</h1>
        <button type="button" onClick={share} aria-label="Share this product" className="mt-0.5 shrink-0 rounded-full p-2 text-muted hover:bg-surface-2 hover:text-ink">
          <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
            <circle cx="15" cy="4.5" r="2.2" />
            <circle cx="5" cy="10" r="2.2" />
            <circle cx="15" cy="15.5" r="2.2" />
            <path d="m7 9 6-3.4M7 11l6 3.4" />
          </svg>
        </button>
      </div>
      {onlyTo && <p className="mt-3 rounded-xl bg-accent-300/20 px-3 py-2 text-sm font-medium text-ink">Ships only to {onlyTo}</p>}
      {shared && <p className="text-xs text-muted" role="status">Link copied</p>}

      {mode !== "admin" && (
        <>
          <p className="mt-6 text-sm font-medium" id="qty-label">
            Quantity
          </p>
          <div className="mt-2 inline-flex h-12 items-center rounded-xl border border-line bg-surface" role="group" aria-labelledby="qty-label">
            <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} aria-label="Fewer" className="flex h-full w-12 items-center justify-center text-xl text-muted hover:text-ink disabled:opacity-40">
              −
            </button>
            <span className="w-12 text-center text-base tabular-nums" aria-live="polite">
              {qty}
            </span>
            <button type="button" onClick={() => setQty((q) => Math.min(50, q + 1))} disabled={qty >= 50} aria-label="More" className="flex h-full w-12 items-center justify-center text-xl text-muted hover:text-ink disabled:opacity-40">
              +
            </button>
          </div>
        </>
      )}

      <div className="mt-6 border-t border-line pt-4">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center justify-between gap-3 text-left">
          <span className="text-[15px]">
            Estimated total <span className="text-sm text-muted">({qty} {qty === 1 ? "unit" : "units"}, incl. service charge and shipping)</span>
            <svg viewBox="0 0 20 20" className={`ml-1 inline h-4 w-4 text-muted transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="m5 8 5 5 5-5" />
            </svg>
          </span>
          <span className="shrink-0 whitespace-nowrap text-xl font-semibold tabular-nums"><Money pkr={total} /></span>
        </button>
        {open && (
          <dl className="mt-3 space-y-1.5 rounded-xl bg-surface-2/60 p-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">
                {qty} × <Money pkr={product.costPrice} />
              </dt>
              <dd className="tabular-nums"><Money pkr={items} /></dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Service charge (per order)</dt>
              <dd className="tabular-nums"><Money pkr={SERVICE_CHARGE} /></dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">{ownFee ? "Shipping (per order)" : onlyTo ? "Shipping, from (per order)" : "Shipping within Pakistan (per order)"}</dt>
              <dd className="tabular-nums"><Money pkr={shippingFee} /></dd>
            </div>
            {!onlyTo && !ownFee && <p className="pt-1 text-xs text-muted">Shipping abroad starts at <Money pkr={abroadFrom} /> per order and is shown when you place it.</p>}
          </dl>
        )}
        <p className="mt-2 text-sm text-muted">{shipsFrom ? `Sent from ${shipsFrom}` : "Made to order"}</p>
      </div>

      <div className="mt-6 space-y-3">
        {mode === "buyer" && (
          <Link href={`/dashboard/orders/new?product=${encodeURIComponent(product.slug)}&qty=${qty}`} className="flex h-14 w-full items-center justify-center rounded-full bg-ink text-base font-semibold text-page transition-colors hover:bg-ink/85">
            Add to order
          </Link>
        )}
        {mode === "public" && (
          <Link href={`/dashboard/catalog/${encodeURIComponent(product.slug)}`} className="flex h-14 w-full items-center justify-center rounded-full bg-ink text-base font-semibold text-page transition-colors hover:bg-ink/85">
            Order from your dashboard
          </Link>
        )}
        {mode === "admin" && editHref && (
          <Link href={editHref} className="flex h-14 w-full items-center justify-center rounded-full bg-ink text-base font-semibold text-page transition-colors hover:bg-ink/85">
            Edit product
          </Link>
        )}
        <div className="grid grid-cols-1 gap-3 @md:grid-cols-2">
          <a href={`/api/listing-images/${product.slug}`} download className={pill}>
            <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M10 3v10m0 0-4-4m4 4 4-4M4 16h12" />
            </svg>
            Download listing pack
          </a>
          {mode === "buyer" ? (
            <SaveButton
              variant="button"
              productId={product._id}
              title={product.title}
              saved={saved}
              labels={{ on: "Listed", off: "Mark as listed" }}
              className="[&>button]:h-12 [&>button]:w-full [&>button]:rounded-full [&>button]:text-[15px]"
            />
          ) : (
            <div className="[&>button]:h-12 [&>button]:rounded-full [&>button]:text-[15px]">
              <CopyListingButton text={listingText} />
            </div>
          )}
        </div>
        {mode === "buyer" && (
          <div className="text-center [&>button]:h-auto [&>button]:w-auto [&>button]:border-0 [&>button]:bg-transparent [&>button]:text-sm [&>button]:text-muted [&>button:hover]:text-ink">
            <CopyListingButton text={listingText} />
          </div>
        )}
      </div>
    </div>
  );
}
