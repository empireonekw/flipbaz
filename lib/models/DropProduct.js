import mongoose from "mongoose";
import { defineModel } from "./define.js";

const { Schema } = mongoose;

/** Currencies a dropshipping product can be priced in. */
export const DROP_CURRENCIES = ["PKR", "USD"];

/**
 * A product in Admin → Instagram Dropshipping. Separate from the member
 * catalog (`Product`): nothing here is shown to buyers yet. `live` is the
 * admin's switch for when this area opens.
 *
 * Photos: `images` are stored files ("/uploads/dropship/…"). An import keeps
 * the original links in `pendingImages` until "Fetch photos" downloads them;
 * a link that fails moves to `failedImages` with the reason in `imageError`.
 *
 * @typedef {Object} DropProduct
 * @property {string} code          the supplier/sheet code, e.g. "MB-001" (unique)
 * @property {string} title
 * @property {string} [brand]
 * @property {string} [size]
 * @property {string} [description]
 * @property {number} price
 * @property {number} [comparePrice]
 * @property {"PKR"|"USD"} currency
 * @property {string[]} images
 * @property {string[]} pendingImages
 * @property {string[]} failedImages
 * @property {string} [imageError]
 * @property {boolean} live
 */
const DropProductSchema = new Schema(
  {
    code: { type: String, required: true, trim: true, maxlength: 40, unique: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    brand: { type: String, trim: true, maxlength: 60, default: "" },
    size: { type: String, trim: true, maxlength: 120, default: "" },
    description: { type: String, trim: true, maxlength: 4000, default: "" },
    price: { type: Number, required: true, min: 0 },
    comparePrice: { type: Number, min: 0 },
    currency: { type: String, enum: DROP_CURRENCIES, default: "USD" },
    images: { type: [String], default: [] },
    // The photo links the product was imported with (to spot changes on re-import).
    sourceImages: { type: [String], default: [] },
    pendingImages: { type: [String], default: [] },
    failedImages: { type: [String], default: [] },
    imageError: { type: String, trim: true, maxlength: 200 },
    live: { type: Boolean, default: false, index: true },
    // The member-inventory Product made from this one while it is live.
    product: { type: Schema.Types.ObjectId, ref: "Product" },
    // Photos copied into that Product, and the drop photos they came from.
    publishedFrom: { type: [String], default: [] },
    // Why a live product is NOT in the inventory (empty when it is).
    publishError: { type: String, trim: true, maxlength: 200 },
  },
  { timestamps: true }
);

DropProductSchema.index({ title: "text", brand: "text", code: "text" });
DropProductSchema.index({ pendingImages: 1 });

export const DropProduct = defineModel("DropProduct", DropProductSchema);
export default DropProduct;
