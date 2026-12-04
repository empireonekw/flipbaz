import mongoose from "mongoose";
import { defineModel } from "./define.js";

const { Schema } = mongoose;

/**
 * A catalog product a buyer has saved to "My listings": the shortlist of
 * items they list (or plan to list) on their own store.
 *
 * @typedef {Object} SavedProduct
 * @property {import("mongoose").Types.ObjectId} buyer
 * @property {import("mongoose").Types.ObjectId} product
 */
const SavedProductSchema = new Schema(
  {
    buyer: { type: Schema.Types.ObjectId, ref: "User", required: true },
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
  },
  { timestamps: true }
);

SavedProductSchema.index({ buyer: 1, product: 1 }, { unique: true });
SavedProductSchema.index({ buyer: 1, createdAt: -1 });

/** Most products one buyer can keep in My listings. */
export const MAX_SAVED_PRODUCTS = 500;

export const SavedProduct = defineModel("SavedProduct", SavedProductSchema);
export default SavedProduct;
