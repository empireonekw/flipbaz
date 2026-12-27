import { HOME_COUNTRY, countriesFor, shipsOnlyTo } from "./shipping.js";

/**
 * Build copy-ready listing text a buyer can paste into Daraz, Shopify,
 * Instagram, etc. Contains no Flip Baz prices.
 * @param {{ title: string, description: string, sizes?: string[], colors?: string[], material?: string, dimensions?: string, processingDays?: number, ship?: { shipsTo?: string[], shipsFrom?: string } }} p
 * @returns {string}
 */
export function buildListingText(p) {
  const lines = [p.title, "", p.description, ""];
  if (p.sizes?.length) lines.push(`Sizes: ${p.sizes.join(", ")}`);
  if (p.colors?.length) lines.push(`Colours: ${p.colors.join(", ")}`);
  if (p.material) lines.push(`Material: ${p.material}`);
  if (p.dimensions) lines.push(`Dimensions: ${p.dimensions}`);
  lines.push("Quality-checked before dispatch.");
  if (p.processingDays) {
    lines.push(`${p.ship?.shipsFrom ? "Ships in" : "Made to order: ships in"} ${p.processingDays}–${p.processingDays + 2} working days${countriesFor(p.ship).includes(HOME_COUNTRY) ? ", cash on delivery available" : ""}.`);
  }
  if (shipsOnlyTo(p.ship)) lines.push(`Ships only to ${shipsOnlyTo(p.ship)}.`);
  return lines.join("\n").trim();
}
