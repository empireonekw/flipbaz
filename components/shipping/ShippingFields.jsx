"use client";

import { useState } from "react";
import Field from "@/components/ui/Field";
import { formatPKR } from "@/lib/format";
import { HOME_COUNTRY, SHIPPING_ZONES, describeShipping } from "@/lib/shipping";

const pill =
  "flex cursor-pointer items-center justify-center rounded-xl border border-line px-3 py-2.5 text-center text-sm has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50 has-[:checked]:font-semibold has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-brand-500/20 dark:has-[:checked]:bg-brand-950/50";

/** One question answered with a row of buttons (radio inputs). */
function Choice({ name, legend, options, value, onChange }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">{legend}</legend>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {options.map(([v, label]) => (
          <label key={v} className={pill}>
            <input type="radio" name={name} value={v} checked={value === v} onChange={() => onChange(v)} className="sr-only" />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const Problem = ({ children }) => (children ? <p className="mt-1.5 text-sm font-medium text-red-600 dark:text-red-400">{children}</p> : null);

/**
 * The shipping box, the same for categories, products and a seller's shop:
 * where to, where from, how much, and a preview of what buyers will see.
 * Read on the server with `parseShipping` (lib/validators/shipping.js).
 *
 * @param {Object} props
 * @param {import("@/lib/models/shippingRule").ShippingRule | null} [props.rule]  current setting
 * @param {{ label: string, rule: Object | null }} [props.inherit]  products: what counts when they have no own setting
 * @param {Record<string, number>} props.fees     normal price per zone
 * @param {Record<string, string>} [props.errors]
 * @param {boolean} [props.seller]                wording for sellers
 */
export default function ShippingFields({ rule, inherit, fees, errors = {}, seller = false }) {
  const list = rule?.shipsTo ?? [];
  const [own, setOwn] = useState(!inherit || Boolean(rule));
  const [to, setTo] = useState(!list.length ? "all" : list.length === 1 && list[0] === HOME_COUNTRY ? "home" : "some");
  const [countries, setCountries] = useState(() => new Set(list));
  const [from, setFrom] = useState(rule?.shipsFrom ?? "");
  const [feeMode, setFeeMode] = useState(rule?.shippingFee == null ? "normal" : rule.shippingFee === 0 ? "free" : "fixed");
  const [price, setPrice] = useState(rule?.shippingFee ? String(rule.shippingFee) : "");

  const toggle = (names, on) =>
    setCountries((old) => {
      const next = new Set(old);
      for (const n of names) if (on) next.add(n);
        else next.delete(n);
      return next;
    });

  const typed = Number(price.replace(/[^\d]/g, ""));
  const preview = {
    shipsTo: to === "all" ? [] : to === "home" ? [HOME_COUNTRY] : [...countries],
    shipsFrom: from,
    shippingFee: feeMode === "free" ? 0 : feeMode === "fixed" && typed ? typed : undefined,
  };
  const unfinished = (to === "some" && !countries.size) || (feeMode === "fixed" && !typed);

  return (
    <section aria-labelledby="shipping-heading" className="rounded-2xl border border-line p-4 sm:p-5">
      <h2 id="shipping-heading" className="text-base font-semibold">
        Shipping
      </h2>
      {inherit ? (
        <div className="mt-3 space-y-2">
          <label className="flex cursor-pointer items-start gap-2.5 text-sm">
            <input type="radio" name="shippingMode" value="inherit" checked={!own} onChange={() => setOwn(false)} className="mt-0.5 h-4 w-4 accent-brand-700" />
            <span>
              {inherit.label}
              <span className="block text-xs text-muted">{describeShipping(inherit.rule, fees)}</span>
            </span>
          </label>
          <label className="flex cursor-pointer items-start gap-2.5 text-sm">
            <input type="radio" name="shippingMode" value="own" checked={own} onChange={() => setOwn(true)} className="mt-0.5 h-4 w-4 accent-brand-700" />
            Different for this product
          </label>
        </div>
      ) : (
        <input type="hidden" name="shippingMode" value="own" />
      )}

      {own && (
        <div className="mt-5 space-y-5">
          <div>
            <Choice
              name="shipsMode"
              legend="1. Where can it be delivered?"
              value={to}
              onChange={setTo}
              options={[
                ["all", "Everywhere"],
                ["home", "Only Pakistan"],
                ["some", "Choose countries"],
              ]}
            />
            {to === "some" && (
              <div className="mt-3 max-h-80 space-y-4 overflow-y-auto rounded-xl border border-line p-3">
                {Object.entries(SHIPPING_ZONES).map(([key, z]) => {
                  const all = z.countries.every((c) => countries.has(c));
                  return (
                    <div key={key}>
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-xs font-semibold text-muted">{z.label}</p>
                        {z.countries.length > 1 && (
                          <button type="button" onClick={() => toggle(z.countries, !all)} className="text-xs font-semibold underline underline-offset-2">
                            {all ? "Clear" : "Tick all"}
                            <span className="sr-only"> in {z.label}</span>
                          </button>
                        )}
                      </div>
                      <div className="mt-1.5 grid grid-cols-1 gap-x-4 gap-y-2 min-[420px]:grid-cols-2 sm:grid-cols-3">
                        {z.countries.map((name) => (
                          <label key={name} className="flex items-center gap-2 text-sm">
                            <input type="checkbox" name="shipsTo" value={name} checked={countries.has(name)} onChange={(e) => toggle([name], e.target.checked)} className="h-4 w-4 rounded accent-brand-700" />
                            {name}
                          </label>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <Problem>{errors.shipsTo}</Problem>
          </div>

          <Field
            label="2. Where is it sent from?"
            name="shipsFrom"
            maxLength={60}
            placeholder={seller ? "Your own city" : "Bahawalpur, Pakistan"}
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            hint={seller ? "Leave empty if you send it from your own city. Fill it in if your stock is somewhere else, e.g. United Kingdom." : "Leave empty if we send it from Bahawalpur. Fill it in if the stock is somewhere else, e.g. United Kingdom."}
            error={errors.shipsFrom}
          />

          <div>
            <Choice
              name="feeMode"
              legend="3. How much does the buyer pay for shipping?"
              value={feeMode}
              onChange={setFeeMode}
              options={[
                ["normal", "Normal price"],
                ["fixed", "My own price"],
                ["free", "Free"],
              ]}
            />
            {feeMode === "normal" && (
              <p className="mt-1.5 text-xs text-muted">
                {Object.entries(SHIPPING_ZONES)
                  .map(([k, z]) => `${z.label} ${formatPKR(fees[k])}`)
                  .join(" · ")}
              </p>
            )}
            {feeMode === "fixed" && (
              <Field
                className="mt-3 sm:max-w-xs"
                label="Price per order, Rs"
                name="shippingFee"
                inputMode="numeric"
                placeholder="e.g. 1500"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                hint="Charged once per order, whichever country it goes to."
                error={errors.shippingFee}
              />
            )}
            {feeMode === "free" && seller && <p className="mt-1.5 text-xs text-muted">You pay the courier yourself, so include it in your product price.</p>}
          </div>

          <p className="rounded-xl bg-surface-2 px-4 py-3 text-sm" aria-live="polite">
            <span className="font-semibold">Buyers will see: </span>
            {unfinished ? "finish the choices above." : describeShipping(preview, fees)}
          </p>
        </div>
      )}
    </section>
  );
}
