"use client";

import { startTransition, useActionState, useState } from "react";
import { useHydrated } from "@/components/ui/useHydrated";
import { saveProductAction } from "./actions";
import { fetchPhotoLinkAction } from "@/app/admin/photo-link-action";
import Field from "@/components/ui/Field";
import Alert from "@/components/ui/Alert";
import { buttonClass } from "@/components/ui/Button";
import ImageManager from "@/components/admin/ImageManager";
import ShippingFields from "@/components/shipping/ShippingFields";
import { estimateProfit } from "@/lib/pricing";
import { estimateShippingFee, shippingOf } from "@/lib/shipping";
import { formatPKR } from "@/lib/format";

/**
 * Create / edit a product. Submits via startTransition so a validation error
 * doesn't wipe chosen photos or edits (React 19 resets <form action> forms).
 *
 * Also used by SELLER accounts for their own products: pass their `action`
 * and `seller` (no slug field, SKU optional, seller wording).
 *
 * @param {{ product?: Object, categories: {_id: string, name: string}[], maxImages: number, fees: Record<string, number>, shop?: Object | null, action?: Function, seller?: boolean }} props
 *   categories need their shipping fields; shop = the seller's shop shipping (seller products)
 */
export default function ProductForm({ product, categories, maxImages, fees, shop = null, action = saveProductAction, seller = false }) {
  const [state, formAction, isPending] = useActionState(action, {});
  const hydrated = useHydrated();
  const errors = state.errors ?? {};
  const v = state.values ?? {};
  const p = product ?? {};
  const val = (k, fallback = "") => v[k] ?? fallback;

  function onSubmit(e) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => formAction(fd));
  }

  // What counts when this product has no shipping of its own: the seller's shop, else its category.
  const [categoryId, setCategoryId] = useState(String(p.category ?? ""));
  const category = categories.find((c) => c._id === categoryId);
  const inherit = {
    label: shop ? (seller ? "Same as my shop" : "Same as the seller's shop") : category ? `Same as the category (${category.name})` : "Same as the category",
    rule: shippingOf({ category }, shop),
  };

  const profit = estimateProfit({
    costPrice: Number(val("costPrice", p.costPrice ?? 0)),
    suggestedRetailPrice: Number(val("suggestedRetailPrice", p.suggestedRetailPrice ?? 0)),
  }, estimateShippingFee(p.shipping ?? inherit.rule, fees));

  return (
    <form onSubmit={onSubmit} method="post" className="space-y-6" noValidate>
      {state.error && <Alert tone="error">{state.error}</Alert>}
      {Object.keys(errors).length > 0 && <Alert tone="error">Please fix the highlighted fields.</Alert>}
      {p._id && <input type="hidden" name="id" value={p._id} />}

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field label="Title" name="title" required defaultValue={val("title", p.title)} error={errors.title} className="sm:col-span-2" />
        {seller ? (
          <Field label="SKU (optional)" name="sku" defaultValue={val("sku", p.sku)} placeholder="Your own product code" hint="Leave empty and we'll make one" error={errors.sku} />
        ) : (
          <>
            <Field label="SKU" name="sku" required defaultValue={val("sku", p.sku)} placeholder="FB-LG-010" error={errors.sku} />
            <Field label="URL slug" name="slug" defaultValue={val("slug", p.slug)} hint="Leave empty to generate from the title" error={errors.slug} />
          </>
        )}
        <Field as="select" label="Category" name="category" required defaultValue={val("category", p.category ?? "")} onChange={(e) => setCategoryId(e.target.value)} error={errors.category}>
          <option value="">Choose…</option>
          {categories.map((c) => (
            <option key={c._id} value={c._id}>
              {c.name}
            </option>
          ))}
        </Field>
        <Field
          label={seller ? "Days to dispatch" : "Processing days"}
          name="processingDays"
          type="number"
          min={0}
          max={60}
          inputMode="numeric"
          defaultValue={val("processingDays", p.processingDays ?? 3)}
          error={errors.processingDays}
        />
        <Field label="Material (optional)" name="material" placeholder="e.g. Cowhide, genuine leather" defaultValue={val("material", p.material ?? "")} error={errors.material} />
        <Field label="Weight, kg (optional)" name="weightKg" inputMode="decimal" placeholder="e.g. 2" defaultValue={val("weightKg", p.weightKg ?? "")} error={errors.weightKg} />
        <Field label="Dimensions (optional)" name="dimensions" placeholder="e.g. 38 × 28 × 10 cm" defaultValue={val("dimensions", p.dimensions ?? "")} error={errors.dimensions} />
        <Field
          label={seller ? "Your price (what buyers pay), Rs" : "Cost price (what buyers pay), Rs"}
          name="costPrice"
          type="number"
          min={0}
          inputMode="numeric"
          required
          defaultValue={val("costPrice", p.costPrice)}
          error={errors.costPrice}
        />
        <Field
          label="Suggested retail price, Rs"
          name="suggestedRetailPrice"
          type="number"
          min={0}
          inputMode="numeric"
          required
          defaultValue={val("suggestedRetailPrice", p.suggestedRetailPrice)}
          hint={p._id ? `Current profit estimate: ${formatPKR(profit)}` : undefined}
          error={errors.suggestedRetailPrice}
        />
        <Field
          as="textarea"
          label="Sizes"
          name="sizes"
          rows={2}
          defaultValue={val("sizes", (p.sizes ?? []).join(", "))}
          hint="Comma or line separated, e.g. S, M, L. Leave empty if one size."
          error={errors.sizes}
        />
        <Field
          as="textarea"
          label="Colours"
          name="colors"
          rows={2}
          defaultValue={val("colors", (p.colors ?? []).join(", "))}
          hint="Comma or line separated. Leave empty if one colour."
          error={errors.colors}
        />
        <Field
          as="textarea"
          label="Description"
          name="description"
          rows={6}
          required
          defaultValue={val("description", p.description)}
          error={errors.description}
          className="sm:col-span-2"
        />
      </div>

      <ShippingFields rule={p.shipping} inherit={inherit} fees={fees} errors={errors} seller={seller} />

      <ImageManager initial={p.images ?? []} max={maxImages} fetchLink={seller ? undefined : fetchPhotoLinkAction} folder="products" />

      <label className="flex items-center gap-3 text-sm font-medium">
        <input
          type="checkbox"
          name="active"
          defaultChecked={v.active !== undefined ? v.active === "on" : p.active ?? true}
          className="h-5 w-5 rounded accent-brand-700"
        />
        {seller ? "Show it to buyers in the inventory" : "Visible in the inventory"}
      </label>

      <div className="flex gap-3 border-t border-line pt-5">
        <button type="submit" disabled={!hydrated || isPending} className={buttonClass({ size: "lg" })}>
          {isPending ? "Saving…" : p._id ? "Save changes" : seller ? "Add product" : "Create product"}
        </button>
      </div>
    </form>
  );
}
