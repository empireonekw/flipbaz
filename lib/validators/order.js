import { z } from "zod";
import { MARKETPLACES } from "../models/constants.js";
import { pkPhone } from "./common.js";
import { paymentProofFields } from "./payment.js";
import { DESTINATION_COUNTRIES, HOME_COUNTRY, postcodeRequired } from "../shipping.js";

/** One line as sent by the order form (prices are looked up server-side). */
export const orderLineSchema = z.object({
  productId: z.string().regex(/^[a-f0-9]{24}$/i, { message: "Choose a product" }),
  qty: z.coerce.number().int().min(1, { message: "Quantity must be at least 1" }).max(50, { message: "Max 50 per line" }),
  size: z.string().trim().max(30).optional().default(""),
  color: z.string().trim().max(40).optional().default(""),
});

/** The `lines` field arrives as a JSON string from a hidden input. */
const linesField = z
  .string()
  .transform((s, ctx) => {
    try {
      return JSON.parse(s);
    } catch {
      ctx.addIssue({ code: "custom", message: "Add at least one product" });
      return z.NEVER;
    }
  })
  .pipe(z.array(orderLineSchema).min(1, { message: "Add at least one product" }).max(20, { message: "Up to 20 items per order" }));

/**
 * Optional rupee amount from a form ("" → undefined; commas/spaces allowed).
 * @param {string} message
 */
const optionalRupees = (message) =>
  z
    .string()
    .trim()
    .transform((v) => v.replace(/[,\s]/g, "").replace(/^rs\.?/i, ""))
    .refine((v) => v === "" || (/^\d{1,9}$/.test(v)), { message })
    .transform((v) => (v === "" ? undefined : Number(v)));

/** What the seller sold it for and what the marketplace kept (both optional). */
export const orderSaleFields = {
  salePrice: optionalRupees("Enter the amount in rupees, e.g. 4500"),
  marketplaceFees: optionalRupees("Enter the fees in rupees, e.g. 450"),
};

/** Editing the sale figures on an existing order. */
export const orderSaleSchema = z.object({
  orderId: z.string().regex(/^[a-f0-9]{24}$/i),
  ...orderSaleFields,
});

/**
 * Customer phone, checked against the destination: Pakistani mobile format at
 * home (stored as 03XXXXXXXXX), any international number abroad (stored as
 * +<country code><number>, 8–15 digits).
 * @param {{ country: string, customerPhone: string, postalCode: string }} v
 * @param {import("zod").RefinementCtx} ctx
 */
function checkDestination(v, ctx) {
  if (v.country === HOME_COUNTRY) {
    const r = pkPhone.safeParse(v.customerPhone);
    if (r.success) v.customerPhone = r.data;
    else ctx.addIssue({ code: "custom", path: ["customerPhone"], message: "Enter a mobile number like 0300 1234567" });
  } else {
    const digits = v.customerPhone.replace(/[\s().-]/g, "");
    if (/^(\+|00)\d{8,15}$/.test(digits)) v.customerPhone = `+${digits.replace(/^(\+|00)/, "")}`;
    else ctx.addIssue({ code: "custom", path: ["customerPhone"], message: "Enter the number with its country code, e.g. +971 50 123 4567" });
  }
  if (postcodeRequired(v.country) && !v.postalCode) {
    ctx.addIssue({ code: "custom", path: ["postalCode"], message: "Enter the postcode / ZIP code" });
  }
}

/** End customer + marketplace details (phone is checked per country in checkDestination). */
export const orderCustomerSchema = z.object({
  customerName: z.string().trim().min(2, { message: "Enter the customer's name" }).max(80),
  customerPhone: z.string().trim().min(1, { message: "Enter the customer's phone number" }).max(25),
  country: z.enum(DESTINATION_COUNTRIES, { message: "Choose the country" }).default(HOME_COUNTRY),
  address: z.string().trim().min(10, { message: "Enter the full delivery address" }).max(300),
  city: z.string().trim().min(2, { message: "Enter the city" }).max(60),
  postalCode: z.string().trim().max(20, { message: "Postcode is too long" }).optional().default(""),
  marketplace: z.enum(MARKETPLACES, { message: "Choose where you made the sale" }),
  marketplaceOrderRef: z.string().trim().max(60).optional().default(""),
  notes: z.string().trim().max(1000).optional().default(""),
  ...orderSaleFields,
});

/** Full "place order" form. */
export const placeOrderSchema = orderCustomerSchema
  .extend({
    lines: linesField,
    ...paymentProofFields,
  })
  .superRefine(checkDestination);

/** Re-submitting payment proof for an existing order. */
export const orderPaymentSchema = z.object({
  orderId: z.string().regex(/^[a-f0-9]{24}$/i),
  ...paymentProofFields,
});
