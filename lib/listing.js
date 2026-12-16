/**
 * Build copy-ready listing text a buyer can paste into Daraz, Shopify,
 * Instagram, etc. Contains no Flip Baz prices.
 * @param {{ title: string, description: string, sizes?: string[], colors?: string[], material?: string, dimensions?: string, processingDays?: number }} p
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
    lines.push(`Made to order: ships in ${p.processingDays}–${p.processingDays + 2} working days, cash on delivery available.`);
  }
  return lines.join("\n").trim();
}
