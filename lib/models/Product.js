import mongoose from "mongoose";
import { defineModel } from "./define.js";

const { Schema } = mongoose;

/**
 * A catalog product (sourced worldwide) buyers can list on their own stores.
 * Non-members only ever receive a teaser of it: see `lib/catalog.js`.
 *
 * MEMBER-ONLY FIELDS: `costPrice`, `suggestedRetailPrice` and anything derived (profit)
 * must never reach non-members. Use the helpers in `lib/catalog.js`, which
 * strip these fields server-side, rather than querying this model directly in
 * public pages.
 *
 * @typedef {Object} Product
 * @property {string} title
 * @property {string} slug                 unique
 * @property {string} description
 * @property {import("mongoose").Types.ObjectId} category
 * @property {string[]} images             storage URLs, first one is the cover
 * @property {string} sku                  unique
 * @property {number} costPrice            PKR the buyer pays Flip Baz (MEMBER-ONLY)
 * @property {number} suggestedRetailPrice PKR we suggest the buyer lists it at
 * @property {string[]} sizes
 * @property {string[]} colors
 * @property {number} processingDays       days to make + QC before dispatch
 * @property {boolean} active              hidden from the catalog when false
 * @property {import("mongoose").Types.ObjectId|null} seller  the SELLER who listed it; null = a Flip Baz product
 */
const ProductSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, required: true, trim: true, maxlength: 4000 },
    category: { type: Schema.Types.ObjectId, ref: "Category", required: true, index: true },
    images: { type: [String], default: [] },
    sku: { type: String, required: true, unique: true, uppercase: true, trim: true },
    costPrice: { type: Number, required: true, min: 0 },
    suggestedRetailPrice: { type: Number, required: true, min: 0 },
    sizes: { type: [String], default: [] },
    colors: { type: [String], default: [] },
    processingDays: { type: Number, default: 3, min: 0, max: 60 },
    // Optional "Highlights" on the product page.
    material: { type: String, trim: true, maxlength: 120 },
    dimensions: { type: String, trim: true, maxlength: 80 },
    weightKg: { type: Number, min: 0, max: 200 },
    active: { type: Boolean, default: true, index: true },
    // Listed by a SELLER account (they ship it themselves); null = Flip Baz's own product.
    seller: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
  },
  { timestamps: true }
);

ProductSchema.index(
  { title: "text", description: "text" },
  { weights: { title: 5, description: 1 }, name: "product_text" }
);
ProductSchema.index({ active: 1, category: 1, createdAt: -1 });

/** Fields that only active members (and admins) may see. */
export const MEMBER_ONLY_PRODUCT_FIELDS = Object.freeze(["costPrice", "suggestedRetailPrice"]);

export const Product = defineModel("Product", ProductSchema);
export default Product;
