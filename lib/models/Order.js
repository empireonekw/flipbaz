import mongoose from "mongoose";
import { defineModel } from "./define.js";
import { MARKETPLACES, ORDER_STATUSES } from "./constants.js";

const { Schema } = mongoose;

/**
 * One line on an order. Title and unit price are snapshotted at order time so
 * later catalog edits don't change past orders.
 */
const OrderItemSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    title: { type: String, required: true },
    sku: String,
    image: String,
    qty: { type: Number, required: true, min: 1, max: 500 },
    variant: {
      size: { type: String, trim: true },
      color: { type: String, trim: true },
    },
    unitPrice: { type: Number, required: true, min: 0 },
  },
  { _id: true }
);

/** One entry in the order's audit trail. */
const StatusHistorySchema = new Schema(
  {
    status: { type: String, enum: ORDER_STATUSES, required: true },
    note: { type: String, trim: true, maxlength: 500 },
    changedBy: { type: Schema.Types.ObjectId, ref: "User" },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

/**
 * An order a buyer places with Flip Baz on behalf of their own customer.
 * Flip Baz makes, quality-checks and ships it directly to that customer.
 *
 * Status flow: PENDING_PAYMENT (buyer pays first) → CONFIRMED ("Placed", payment
 * approved) → IN_PRODUCTION → QC_PASSED ("Quality check": the shipper uploads a
 * QC video, the buyer approves it or asks for a remake, which sends it back to
 * IN_PRODUCTION at no extra cost) → SHIPPED → DELIVERED, or CANCELLED. Every
 * change is appended to `statusHistory`.
 *
 * @typedef {Object} Order
 * @property {string} orderNumber          human-friendly id, e.g. "FB-261125-7K2Q"
 * @property {import("mongoose").Types.ObjectId} buyer   the member who placed it
 * @property {import("mongoose").Types.ObjectId|null} seller  SELLER who ships it (all items are theirs); null = Flip Baz
 * @property {Object[]} items
 * @property {string} customerName
 * @property {string} customerPhone
 * @property {string} address
 * @property {string} city
 * @property {string} country            destination country ("Pakistan" for domestic)
 * @property {string} [postalCode]
 * @property {string} marketplace          where the buyer made the sale
 * @property {string} [marketplaceOrderRef]
 * @property {number} subtotal             PKR
 * @property {number} serviceCharge        PKR Flip Baz's fixed charge per order (0 on older orders)
 * @property {number} shippingFee          PKR
 * @property {number} total                PKR (subtotal + serviceCharge + shippingFee)
 * @property {import("mongoose").Types.ObjectId} [payment]
 * @property {string} status
 * @property {string} [courier]
 * @property {string} [trackingNumber]
 * @property {string} [notes]
 * @property {number} [salePrice]          PKR the end customer paid the buyer (optional, for profit)
 * @property {number} [marketplaceFees]    PKR the marketplace kept: commission, payment fees… (optional)
 * @property {Object[]} statusHistory
 */
const OrderSchema = new Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    buyer: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    // The SELLER whose products these are and who ships the order; null = Flip Baz fulfils it.
    seller: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
    items: {
      type: [OrderItemSchema],
      validate: [(v) => Array.isArray(v) && v.length > 0, "Order needs at least one item"],
    },
    customerName: { type: String, required: true, trim: true, maxlength: 80 },
    customerPhone: { type: String, required: true, trim: true, maxlength: 20 },
    address: { type: String, required: true, trim: true, maxlength: 300 },
    city: { type: String, required: true, trim: true, maxlength: 60 },
    // Older orders have no country: they were all within Pakistan.
    country: { type: String, trim: true, maxlength: 60, default: "Pakistan" },
    postalCode: { type: String, trim: true, maxlength: 20 },
    marketplace: { type: String, enum: MARKETPLACES, default: "Other" },
    marketplaceOrderRef: { type: String, trim: true, maxlength: 60 },
    subtotal: { type: Number, required: true, min: 0 },
    serviceCharge: { type: Number, default: 0, min: 0 },
    shippingFee: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    payment: { type: Schema.Types.ObjectId, ref: "Payment" },
    status: {
      type: String,
      enum: ORDER_STATUSES,
      default: "PENDING_PAYMENT",
      index: true,
    },
    courier: { type: String, trim: true, maxlength: 60 },
    trackingNumber: { type: String, trim: true, maxlength: 60 },
    notes: { type: String, trim: true, maxlength: 1000 },
    // Buyer-entered sale figures, only used for their own profit analytics.
    salePrice: { type: Number, min: 0, max: 100000000 },
    marketplaceFees: { type: Number, min: 0, max: 100000000 },
    statusHistory: { type: [StatusHistorySchema], default: [] },
    // --- Orders shipped by a SELLER (seller != null) ---
    // The seller must confirm (or decline) once the buyer's payment is approved.
    sellerConfirmedAt: Date,
    declineReason: { type: String, trim: true, maxlength: 500 },
    // Declined (or otherwise cancelled after payment): the admin owes the buyer a refund.
    refundDue: { type: Boolean, default: false, index: true },
    refundedAt: Date,
    refundNote: { type: String, trim: true, maxlength: 300 },
    // What the seller earns, fixed when the payment is approved (rate can change later).
    // net = items + shipping (the buyer pays Flip Baz's service charge on top). Older
    // orders may carry a commission taken from the items (net = items - commission + shipping).
    sellerEarning: {
      rate: Number, // percent, e.g. 10
      items: Number,
      commission: Number,
      shipping: Number,
      net: Number,
    },
    // Payable from this time (delivery + hold days); cleared when paid out.
    payoutAvailableAt: { type: Date, index: true },
    payout: { type: Schema.Types.ObjectId, ref: "SellerPayout", index: true },
    // --- Quality check (lib/qc.js) ---
    // The current QC video (private upload) and the buyer's answer:
    // WAITING (buyer to watch) → APPROVED (can ship) or REMAKE (back to production).
    qc: {
      video: String,
      uploadedAt: Date,
      uploadedBy: { type: Schema.Types.ObjectId, ref: "User" },
      status: { type: String, enum: ["WAITING", "APPROVED", "REMAKE"] },
      note: { type: String, trim: true, maxlength: 500 },
      decidedAt: Date,
      rounds: { type: Number, default: 0 },
    },
  },
  { timestamps: true }
);

OrderSchema.index({ buyer: 1, createdAt: -1 });
OrderSchema.index({ status: 1, createdAt: -1 });
OrderSchema.index({ seller: 1, status: 1, createdAt: -1 });

/**
 * Generate a short, readable order number like "FB-261125-7K2Q".
 * Uniqueness is enforced by the index; callers retry on a duplicate key.
 * @param {Date} [date]
 * @returns {string}
 */
export function generateOrderNumber(date = new Date()) {
  const yy = String(date.getFullYear()).slice(-2);
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  let suffix = "";
  for (let i = 0; i < 4; i++) suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  return `FB-${yy}${mm}${dd}-${suffix}`;
}

export const Order = defineModel("Order", OrderSchema);
export default Order;
