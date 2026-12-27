import { connectDB } from "./db.js";
import { Setting } from "./models/Setting.js";
import { DEFAULT_ZONE_FEES } from "./shipping.js";

/** Rupees per US dollar when no rate has been saved (env USD_PKR_RATE, else 280). */
export const DEFAULT_USD_PKR_RATE = Number(process.env.USD_PKR_RATE) > 0 ? Number(process.env.USD_PKR_RATE) : 280;

/**
 * Rupees per US dollar, set in Admin → Instagram Dropshipping. Used to turn
 * dollar prices into rupees for the inventory, and for the Rs/$ switch buyers see.
 * @returns {Promise<number>}
 */
export async function getUsdRate() {
  await connectDB();
  const s = await Setting.findOne({ key: "usdPkrRate" }).lean();
  const n = Number(s?.value);
  return n > 0 ? n : DEFAULT_USD_PKR_RATE;
}

/**
 * Today's US dollars per pound and per euro, to prefill the import form
 * (European Central Bank rates from frankfurter.dev; nothing about us is sent).
 * If the service can't be reached, the rates used for the last import, else null.
 * @returns {Promise<{ GBP: number|null, EUR: number|null, live: boolean }>}
 */
export async function getDollarRates() {
  const one = async (base) => {
    const res = await fetch(`https://api.frankfurter.dev/v1/latest?base=${base}&symbols=USD`, { cache: "no-store", signal: AbortSignal.timeout(5000) });
    const n = Number((await res.json())?.rates?.USD);
    if (!res.ok || !(n > 0)) throw new Error("no rate");
    return n;
  };
  try {
    const [GBP, EUR] = await Promise.all([one("GBP"), one("EUR")]);
    return { GBP, EUR, live: true };
  } catch {
    await connectDB();
    const saved = (await Setting.findOne({ key: "dollarRates" }).lean())?.value;
    return { GBP: Number(saved?.GBP) || null, EUR: Number(saved?.EUR) || null, live: false };
  }
}

/**
 * Remember the dollar rate an import used (the fallback above).
 * @param {"GBP"|"EUR"} currency
 * @param {number} rate
 */
export async function saveDollarRate(currency, rate) {
  await connectDB();
  await Setting.updateOne({ key: "dollarRates" }, { $set: { [`value.${currency}`]: rate } }, { upsert: true });
}

/**
 * Normal shipping price (PKR) per zone, set in Admin → Shipping.
 * @returns {Promise<Record<import("./shipping.js").ShippingZone, number>>}
 */
export async function getShippingFees() {
  await connectDB();
  const saved = (await Setting.findOne({ key: "shippingFees" }).lean())?.value ?? {};
  return Object.fromEntries(Object.entries(DEFAULT_ZONE_FEES).map(([k, d]) => [k, Number.isFinite(saved[k]) ? saved[k] : d]));
}

/** @param {Record<string, number>} fees  validated, one per zone */
export async function setShippingFees(fees) {
  await connectDB();
  await Setting.updateOne({ key: "shippingFees" }, { $set: { value: fees } }, { upsert: true });
}

/** @param {number} rate */
export async function setUsdRate(rate) {
  await connectDB();
  await Setting.updateOne({ key: "usdPkrRate" }, { $set: { value: rate } }, { upsert: true });
}
