"use client";

import { startTransition, useActionState } from "react";
import { useHydrated } from "@/components/ui/useHydrated";
import Field from "@/components/ui/Field";
import Alert from "@/components/ui/Alert";
import { buttonClass } from "@/components/ui/Button";
import ImageManager from "@/components/admin/ImageManager";
import { fetchPhotoLinkAction } from "@/app/admin/photo-link-action";
import { saveDropProductAction } from "./actions";

/**
 * Add / edit an Instagram Dropshipping product. Submits via startTransition so
 * a validation error keeps chosen photos (React 19 resets <form action> forms).
 * @param {{ product?: Object, maxImages: number }} props
 */
export default function DropProductForm({ product, maxImages }) {
  const [state, formAction, isPending] = useActionState(saveDropProductAction, {});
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

  return (
    <form onSubmit={onSubmit} method="post" className="space-y-6" noValidate>
      {state.error && <Alert tone="error">{state.error}</Alert>}
      {Object.keys(errors).length > 0 && <Alert tone="error">Please fix the highlighted fields.</Alert>}
      {p._id && <input type="hidden" name="id" value={p._id} />}

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field label="Product name" name="title" required defaultValue={val("title", p.title)} error={errors.title} className="sm:col-span-2" />
        <Field label="Code" name="code" required placeholder="e.g. MB-001" defaultValue={val("code", p.code)} error={errors.code} />
        <Field label="Brand (optional)" name="brand" defaultValue={val("brand", p.brand)} error={errors.brand} />
        <Field as="select" label="Currency" name="currency" defaultValue={val("currency", p.currency ?? "USD")} error={errors.currency}>
          <option value="USD">US dollars ($)</option>
          <option value="PKR">Pakistani rupees (Rs)</option>
        </Field>
        <Field label="Size (optional)" name="size" placeholder="e.g. 30W × 20H × 10D cm" defaultValue={val("size", p.size)} error={errors.size} />
        <Field label="Price" name="price" inputMode="decimal" required defaultValue={val("price", p.price ?? "")} error={errors.price} />
        <Field
          label="Compare price (optional)"
          name="comparePrice"
          inputMode="decimal"
          hint="The higher 'was' price shown crossed out"
          defaultValue={val("comparePrice", p.comparePrice ?? "")}
          error={errors.comparePrice}
        />
        <Field as="textarea" label="Description (optional)" name="description" rows={5} defaultValue={val("description", p.description)} error={errors.description} className="sm:col-span-2" />
      </div>

      <ImageManager initial={p.images ?? []} max={maxImages} fetchLink={fetchPhotoLinkAction} folder="dropship" />

      <label className="flex items-center gap-3 text-sm font-medium">
        <input type="checkbox" name="live" defaultChecked={v.live !== undefined ? v.live === "on" : (p.live ?? false)} className="h-5 w-5 rounded accent-plum-700" />
        Live (leave off to keep it hidden)
      </label>

      <div className="flex gap-3 border-t border-line pt-5">
        <button type="submit" disabled={!hydrated || isPending} className={buttonClass({ size: "lg" })}>
          {isPending ? "Saving…" : p._id ? "Save changes" : "Add product"}
        </button>
      </div>
    </form>
  );
}
