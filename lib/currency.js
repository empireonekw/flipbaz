/**
 * Currencies a supplier's sheet can be priced in. Plain data (no server
 * imports), so the import form and the importer agree.
 */
export const SHEET_CURRENCIES = Object.freeze({
  GBP: { symbol: "£", label: "British pounds (£)" },
  EUR: { symbol: "€", label: "Euros (€)" },
  USD: { symbol: "$", label: "US dollars ($)" },
  PKR: { symbol: "Rs ", label: "Pakistani rupees (Rs)" },
});

const SIGNS = [
  ["GBP", /£|\bgbp\b|\bpounds?\b/i],
  ["EUR", /€|\beur\b|\beuros?\b/i],
  ["PKR", /₨|\bpkr\b|\brs\b|\brupees?\b/i],
  ["USD", /\$|\busd\b|\bdollars?\b/i],
];

/**
 * The currency a text names ("Price (£)", "€153", "USD"), or null when it
 * names none or more than one.
 * @param {string} text
 * @returns {keyof typeof SHEET_CURRENCIES | null}
 */
export function currencyIn(text) {
  const found = SIGNS.filter(([, rx]) => rx.test(String(text ?? "")));
  return found.length === 1 ? found[0][0] : null;
}
