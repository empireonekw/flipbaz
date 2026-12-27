import mongoose from "mongoose";

/**
 * Shipping settings of one product (`Product.shipping`) or a SELLER's whole
 * shop (`User.shopShipping`). Categories have the same three fields.
 * Which one counts: see `shippingOf` in lib/shipping.js.
 *
 * @typedef {Object} ShippingRule
 * @property {string[]} shipsTo      only these countries; empty = everywhere
 * @property {string} [shipsFrom]    where it is sent from; empty = our workshop / the seller's address
 * @property {number} [shippingFee]  PKR per order; missing = the normal price for the customer's country
 */
export const ShippingRuleSchema = new mongoose.Schema(
  {
    shipsTo: { type: [String], default: [] },
    shipsFrom: { type: String, trim: true, maxlength: 60 },
    shippingFee: { type: Number, min: 0 },
  },
  { _id: false }
);
