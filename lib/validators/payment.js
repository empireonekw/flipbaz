import { z } from "zod";
/** Methods buyers can pay with now (lib/payments/accounts.js). EasyPaisa stays valid on old records. */
const BUYER_PAYMENT_METHODS = ["BANK_TRANSFER", "JAZZCASH"];

const MAX_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

/**
 * Screenshot upload. The server re-checks the real file type from its bytes
 * in lib/storage.js; this gives quick, friendly messages first.
 */
export const screenshotFile = z
  .any()
  .refine((f) => f && typeof f === "object" && typeof f.arrayBuffer === "function" && f.size > 0, {
    message: "Please attach a screenshot of your payment",
  })
  .refine((f) => !f?.size || f.size <= MAX_BYTES, { message: "Screenshot must be 5 MB or smaller" })
  .refine((f) => !f?.type || IMAGE_TYPES.includes(f.type), {
    message: "Screenshot must be a JPG, PNG, WebP or GIF image",
  });

/** Shared proof-of-payment fields. */
export const paymentProofFields = {
  method: z.enum(BUYER_PAYMENT_METHODS, { message: "Choose how you paid" }),
  // Optional: the screenshot is the proof. When given it's checked for reuse.
  transactionId: z
    .string()
    .trim()
    .max(60, { message: "Transaction ID is too long" })
    .regex(/^[A-Za-z0-9\-_/. ]*$/, { message: "Use only letters, numbers and - _ / ." })
    .refine((v) => v === "" || v.length >= 4, { message: "That transaction ID looks too short" }),
  screenshot: screenshotFile,
};

/** Membership checkout form. */
export const membershipPaymentSchema = z.object({
  planId: z.string().regex(/^[a-f0-9]{24}$/i, { message: "Please choose a plan" }),
  ...paymentProofFields,
});
