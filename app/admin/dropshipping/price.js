import { formatPKR } from "@/lib/format";

/** "$1,299" or "Rs 1,500". */
export function dropPrice(amount, currency) {
  if (amount == null) return "";
  if (currency === "PKR") return formatPKR(amount);
  return `$${Number(amount).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}
