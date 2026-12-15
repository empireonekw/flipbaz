import { connectDB } from "./db.js";
import { Setting } from "./models/Setting.js";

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

/** @param {number} rate */
export async function setUsdRate(rate) {
  await connectDB();
  await Setting.updateOne({ key: "usdPkrRate" }, { $set: { value: rate } }, { upsert: true });
}
