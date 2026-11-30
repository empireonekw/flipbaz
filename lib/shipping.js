import { DEFAULT_SHIPPING_FEE } from "./pricing.js";

/**
 * Where we deliver, and what shipping costs per order (PKR).
 *
 * Countries are grouped into zones with one flat fee per order. The fees are
 * read from NEXT_PUBLIC_SHIPPING_FEE_* env vars (the order form shows the
 * total live, so they must be public); the numbers below are only fallbacks.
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

/** Every country a seller can pick, Pakistan first. */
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

/**
 * Flat shipping fee for one order to this country.
 * @param {string} [country]
 * @returns {number}
 */
export function shippingFeeFor(country = HOME_COUNTRY) {
  return SHIPPING_ZONES[zoneFor(country)].fee;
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
