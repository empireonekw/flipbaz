import { z } from "zod";
import { DESTINATION_COUNTRIES, HOME_COUNTRY, SHIPPING_ZONES } from "../shipping.js";
import { fieldErrors } from "./common.js";

/** Highest shipping price anyone can set, so a typo can't ask buyers for a fortune. */
export const MAX_SHIPPING_FEE = 100_000;

/** A shipping price typed in a form: whole rupees; commas, spaces and "Rs" are fine. */
const feeField = z
  .string()
  .trim()
  .transform((v) => v.replace(/^rs\.?/i, "").replace(/[,\s]/g, ""))
  .refine((v) => /^\d+$/.test(v), { message: "Enter the price in rupees, e.g. 1500" })
  .transform(Number)
  .refine((n) => n <= MAX_SHIPPING_FEE, { message: "That price is too high" });

const ruleSchema = z.object({
  shipsTo: z.array(z.enum(DESTINATION_COUNTRIES, { message: "Choose countries from the list" })).min(1, { message: "Tick at least one country" }).optional().default([]),
  shipsFrom: z.string().trim().max(60, { message: "Keep it under 60 letters" }),
  shippingFee: feeField.optional(),
});

/**
 * Read the shipping box (components/shipping/ShippingFields.jsx) from a form.
 * @param {FormData} formData
 * @returns {{ rule?: import("../models/shippingRule.js").ShippingRule | null, errors?: Record<string, string> }}
 *   rule: null = no own setting (follow the shop or category); undefined = the form had no shipping box
 */
export function parseShipping(formData) {
  if (!formData.has("shippingMode")) return {};
  if (formData.get("shippingMode") !== "own") return { rule: null };
  const to = formData.get("shipsMode");
  const fee = formData.get("feeMode");
  const parsed = ruleSchema.safeParse({
    shipsTo: to === "some" ? formData.getAll("shipsTo").map(String) : to === "home" ? [HOME_COUNTRY] : undefined,
    shipsFrom: String(formData.get("shipsFrom") ?? ""),
    shippingFee: fee === "fixed" ? String(formData.get("shippingFee") ?? "") : fee === "free" ? "0" : undefined,
  });
  return parsed.success ? { rule: parsed.data } : { errors: fieldErrors(parsed.error) };
}

/** Admin → Shipping: the normal price of every zone. */
export const zoneFeesSchema = z.object(Object.fromEntries(Object.keys(SHIPPING_ZONES).map((k) => [k, feeField])));
