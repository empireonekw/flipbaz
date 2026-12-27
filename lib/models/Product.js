import mongoose from "mongoose";
import { defineModel } from "./define.js";
import { ShippingRuleSchema } from "./shippingRule.js";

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
 * @property {"PENDING"|"APPROVED"|"REJECTED"} reviewStatus  admin review of a SELLER's product; only APPROVED is shown to buyers
 * @property {string} [reviewNote]         admin's reason when rejected
 * @property {Date} [submittedAt]          when the seller last sent it for review
 * @property {Date} [reviewedAt]
 */
/** Admin review states for a SELLER's product. */
export const PRODUCT_REVIEW_STATUSES = Object.freeze(["PENDING", "APPROVED", "REJECTED"]);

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
    // Own shipping settings; missing = follow the seller's shop, else the category.
    shipping: { type: ShippingRuleSchema, default: undefined },
    active: { type: Boolean, default: true, index: true },
    // Listed by a SELLER account (they ship it themselves); null = Flip Baz's own product.
    seller: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
    // Set when this product is published from Admin → Instagram Dropshipping (kept in sync from there).
    dropProduct: { type: Schema.Types.ObjectId, ref: "DropProduct", index: true, sparse: true },
    // Sheet import (Admin → Sellers → Import): photo links still to download,
    // the links it was imported with, and whether to switch it on once a photo arrives.
    pendingImages: { type: [String], default: undefined },
    importImages: { type: [String], default: undefined },
    activateOnPhotos: { type: Boolean, default: undefined },
    // Photo links that failed to download, and why (shown in the import page).
    failedImages: { type: [String], default: undefined },
    imageError: { type: String, trim: true, maxlength: 200 },
    // Admin review of SELLER products. Flip Baz's own products (and older seller
    // products, which have no value) count as approved.
    reviewStatus: { type: String, enum: PRODUCT_REVIEW_STATUSES, default: "APPROVED", index: true },
    reviewNote: { type: String, trim: true, maxlength: 500 },
    submittedAt: Date,
    reviewedAt: Date,
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

ProductSchema.index(
  { title: "text", description: "text" },
  { weights: { title: 5, description: 1 }, name: "product_text" }
);
ProductSchema.index({ active: 1, category: 1, createdAt: -1 });

/**
 * Query filter for products buyers may see and order: switched on, and not
 * waiting for or refused in admin review. EVERY buyer-facing product query
 * must use it (catalog, product page, order form, downloads, saved listings).
 */
export const LIVE_PRODUCT = Object.freeze({ active: true, reviewStatus: { $nin: ["PENDING", "REJECTED"] } });

/** Fields that only active members (and admins) may see. */
export const MEMBER_ONLY_PRODUCT_FIELDS = Object.freeze(["costPrice", "suggestedRetailPrice"]);

export const Product = defineModel("Product", ProductSchema);
export default Product;
