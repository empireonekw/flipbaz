import mongoose from "mongoose";
import { defineModel } from "./define.js";

const { Schema } = mongoose;

/**
 * Money Flip Baz sent to a SELLER for their delivered orders (after the hold
 * period), net of Flip Baz's fee. Created by an admin with "Mark as paid";
 * each included order gets `payout` set to this record so it's never paid twice.
 *
 * @typedef {Object} SellerPayout
 * @property {import("mongoose").Types.ObjectId} seller
 * @property {import("mongoose").Types.ObjectId[]} orders
 * @property {number} amount        PKR sent (sum of the orders' net earnings)
 * @property {number} commission    PKR Flip Baz kept on these orders (for records)
 * @property {"JAZZCASH"|"EASYPAISA"|"BANK_TRANSFER"} method
 * @property {Object} account       snapshot of the seller's payout account at the time
 * @property {string} reference     transaction id / bank reference
 * @property {string} [note]
 * @property {import("mongoose").Types.ObjectId} paidBy
 * @property {Date} paidAt
 */
const SellerPayoutSchema = new Schema(
  {
    seller: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    orders: { type: [{ type: Schema.Types.ObjectId, ref: "Order" }], default: [] },
    amount: { type: Number, required: true, min: 0 },
    commission: { type: Number, default: 0, min: 0 },
    method: { type: String, enum: ["JAZZCASH", "EASYPAISA", "BANK_TRANSFER"], required: true },
    account: {
      accountTitle: String,
      accountNumber: String,
      bankName: String,
    },
    reference: { type: String, required: true, trim: true, maxlength: 80 },
    note: { type: String, trim: true, maxlength: 300 },
    paidBy: { type: Schema.Types.ObjectId, ref: "User" },
    paidAt: { type: Date, required: true },
  },
  { timestamps: true }
);

SellerPayoutSchema.index({ seller: 1, paidAt: -1 });

export const SellerPayout = defineModel("SellerPayout", SellerPayoutSchema);
export default SellerPayout;
