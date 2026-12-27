import { DEFAULT_SHIPPING_FEE } from "./pricing.js";
import { formatPKR } from "./format.js";

/**
 * Where we deliver, and what shipping costs per order (PKR).
 *
 * Countries are grouped into zones with one flat fee per order, set in
 * Admin → Shipping. The fees below (NEXT_PUBLIC_SHIPPING_FEE_* env vars, else
 * the numbers) only count until an admin saves prices there.
 * Free of server imports so client components can use it.
 */

/** Env value as a positive number, else the fallback. Env must be read as literal
 *  `process.env.NEXT_PUBLIC_…` so Next inlines it into the browser bundle. */
const fee = (value, fallback) => Number(value) || fallback;

/** @typedef {"PK"|"GULF"|"EUROPE"|"NORTH_AMERICA"|"OCEANIA"|"ASIA"|"REST"} ShippingZone */

/** Zone definitions, in the order the country list shows them. */
export const SHIPPING_ZONES = Object.freeze({
  PK: { label: "Pakistan", fee: DEFAULT_SHIPPING_FEE, countries: ["Pakistan"] },
  GULF: {
    label: "Gulf",
    fee: fee(process.env.NEXT_PUBLIC_SHIPPING_FEE_GULF, 3500),
    countries: ["United Arab Emirates", "Saudi Arabia", "Qatar", "Oman", "Kuwait", "Bahrain"],
  },
  EUROPE: {
    label: "UK & Europe",
    fee: fee(process.env.NEXT_PUBLIC_SHIPPING_FEE_EUROPE, 5500),
    countries: ["United Kingdom", "Ireland", "Germany", "France", "Italy", "Spain", "Netherlands", "Belgium", "Sweden", "Norway", "Denmark", "Switzerland", "Austria", "Poland"],
  },
  NORTH_AMERICA: {
    label: "North America",
    fee: fee(process.env.NEXT_PUBLIC_SHIPPING_FEE_NORTH_AMERICA, 6000),
    countries: ["United States", "Canada"],
  },
  OCEANIA: {
    label: "Australia & New Zealand",
    fee: fee(process.env.NEXT_PUBLIC_SHIPPING_FEE_OCEANIA, 6500),
    countries: ["Australia", "New Zealand"],
  },
  ASIA: {
    label: "Asia",
    fee: fee(process.env.NEXT_PUBLIC_SHIPPING_FEE_ASIA, 5000),
    countries: ["Malaysia", "Singapore", "Turkey", "Japan", "South Korea", "China", "Hong Kong", "Bangladesh", "Sri Lanka"],
  },
  REST: {
    label: "Rest of the world",
    fee: fee(process.env.NEXT_PUBLIC_SHIPPING_FEE_REST, 7000),
    countries: ["South Africa", "Other country"],
  },
});

/** Every country a buyer can pick, Pakistan first. */
export const DESTINATION_COUNTRIES = Object.freeze(Object.values(SHIPPING_ZONES).flatMap((z) => z.countries));

export const HOME_COUNTRY = "Pakistan";

/** Countries where many addresses have no postcode, so we don't require one. */
const POSTCODE_OPTIONAL = new Set([HOME_COUNTRY, ...SHIPPING_ZONES.GULF.countries, "Hong Kong", "Other country"]);

/**
 * Zone key for a country (unknown countries count as REST).
 * @param {string} country
 * @returns {ShippingZone}
 */
export function zoneFor(country) {
  for (const [key, z] of Object.entries(SHIPPING_ZONES)) if (z.countries.includes(country)) return /** @type {ShippingZone} */ (key);
  return "REST";
}

/** Fallback price per zone; the live ones are set in Admin → Shipping (`getShippingFees` in lib/settings.js). */
export const DEFAULT_ZONE_FEES = Object.freeze(Object.fromEntries(Object.entries(SHIPPING_ZONES).map(([k, z]) => [k, z.fee])));

/**
 * Normal shipping price for one order to this country.
 * @param {string} country
 * @param {Record<string, number>} fees  price per zone
 * @returns {number}
 */
export const shippingFeeFor = (country, fees) => fees[zoneFor(country)];

/**
 * Shipping settings ("rules") can sit on a product, on a SELLER's whole shop or
 * on a category (fields: lib/models/shippingRule.js). The most specific one
 * counts as a whole; null = none, so it ships everywhere at the normal prices.
 * @param {{ shipping?: Object, category?: Object }} product  category populated with CATEGORY_SHIPPING_FIELDS
 * @param {Object | null} [shop]  the seller's `shopShipping`
 * @returns {{ shipsTo: string[], shipsFrom?: string, shippingFee?: number } | null}
 */
export function shippingOf(product, shop) {
  const r = product.shipping ?? shop ?? product.category;
  if (!r || (!r.shipsTo?.length && !r.shipsFrom && r.shippingFee == null)) return null;
  return { shipsTo: r.shipsTo ?? [], shipsFrom: r.shipsFrom || undefined, shippingFee: r.shippingFee ?? undefined };
}

/** Category fields `shippingOf` needs (for `.populate("category", …)`). */
export const CATEGORY_SHIPPING_FIELDS = "shipsTo shipsFrom shippingFee";

/** Countries a rule allows. @returns {readonly string[]} */
export const countriesFor = (rule) => (rule?.shipsTo?.length ? rule.shipsTo : DESTINATION_COUNTRIES);

/** Countries all these rules allow (one order = one address). @returns {string[]} */
export const commonCountries = (rules) => DESTINATION_COUNTRIES.filter((c) => rules.every((r) => countriesFor(r).includes(c)));

/** "United Kingdom" / "Ireland and United Kingdom", or null when it ships everywhere. */
export function shipsOnlyTo(rule) {
  const list = rule?.shipsTo ?? [];
  return list.length ? new Intl.ListFormat("en-GB").format(list) : null;
}

/** Shipping for one order: the highest price among its items, charged once. */
export const orderShippingFee = (rules, country, fees) =>
  rules.length ? Math.max(...rules.map((r) => r?.shippingFee ?? shippingFeeFor(country, fees))) : shippingFeeFor(country, fees);

/** Is everything sent from the same place? Two places mean two parcels, so two orders. */
export const sameOrigin = (rules) => new Set(rules.map((r) => (r?.shipsFrom ?? "").trim().toLowerCase())).size <= 1;

/** Shipping used in estimates: the rule's own price, else Pakistan's, else the cheapest allowed country's. */
export function estimateShippingFee(rule, fees) {
  if (rule?.shippingFee != null) return rule.shippingFee;
  const list = countriesFor(rule);
  return list.includes(HOME_COUNTRY) ? fees.PK : Math.min(...list.map((c) => shippingFeeFor(c, fees)));
}

/** A rule in plain words: "Ships only to United Kingdom · Sent from United Kingdom · Shipping Rs 1,200 per order". */
export function describeShipping(rule, fees) {
  const only = shipsOnlyTo(rule);
  const fee = rule?.shippingFee;
  const cheapest = Math.min(...countriesFor(rule).map((c) => shippingFeeFor(c, fees)));
  return [
    only ? `Ships only to ${only}` : "Ships everywhere",
    rule?.shipsFrom?.trim() && `Sent from ${rule.shipsFrom.trim()}`,
    fee === 0 ? "Free shipping" : fee != null ? `Shipping ${formatPKR(fee)} per order` : `Shipping from ${formatPKR(cheapest)} per order`,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** @param {string} [country] */
export const isInternational = (country) => Boolean(country) && country !== HOME_COUNTRY;

/** @param {string} country */
export const postcodeRequired = (country) => !POSTCODE_OPTIONAL.has(country);

/**
 * "Lahore" for Pakistan, "Dubai, United Arab Emirates" abroad.
 * @param {{ city?: string, country?: string }} order
 */
export function placeLabel({ city, country }) {
  return isInternational(country) ? `${city}, ${country}` : city ?? "";
}
