import mongoose from "mongoose";
import { defineModel } from "./define.js";
import { ShippingRuleSchema } from "./shippingRule.js";
import { ROLES, SELLER_ID_TYPES, SELLER_VERIFICATION_STATUSES } from "./constants.js";

/**
 * A Flip Baz account:
 *   - BUYER: buys a membership, sees our catalog with prices and places orders
 *     for their own customers (they resell on Daraz, Shopify, Etsy…).
 *   - SELLER: lists their own products in the catalog (free for now) and ships
 *     the orders buyers place for those products. Their shop name is `storeName`.
 *   - ADMIN: the Flip Baz team (catalog, payments, orders, members).
 *
 * `passwordHash` is excluded from queries by default (`select: false`); ask for
 * it explicitly with `.select("+passwordHash")` when checking a login.
 *
 * @typedef {Object} User
 * @property {string} name
 * @property {string} email       unique, lower-cased
 * @property {string} [phone]
 * @property {string} [whatsapp]
 * @property {string} [country]
 * @property {string} [city]
 * @property {string} passwordHash bcrypt hash (Google-only accounts get a hash of a random secret)
 * @property {string} [googleId]   Google account id, when they use "Continue with Google"
 * @property {"BUYER"|"SELLER"|"ADMIN"} role
 * @property {boolean} isActive   false = account disabled by an admin
 * @property {number} sessionVersion  must match the session token; bump to revoke all sessions
 * @property {string} [storeName]        shop/brand name (required for sellers)
 * @property {Date} [sellerSince]        when the SELLER account was created
 * @property {{ method: string, accountTitle: string, accountNumber: string, bankName?: string }} [payoutAccount]  SELLER: where earnings are sent
 * @property {Object} [sellerVerification] SELLER identity check, done before the first listing:
 *   status (NOT_STARTED → PENDING → APPROVED, or REJECTED → send again), idType (CNIC /
 *   DRIVING_LICENSE / PASSPORT), idNumber, idFront/idBack/selfie (private upload URLs; no back for
 *   a passport), submittedAt, reviewedAt, reviewedBy, note (reason shown to the seller).
 *   cnicNumber/cnicFront/cnicBack are from older sign-ups (CNIC at sign-up).
 * @property {string[]} sellingPlatforms where they sell (Daraz, Shopify…)
 * @property {{ sellingAccountAt?: Date, firstListingAt?: Date }} onboarding  self-reported launch steps
 * @property {number} balance            PKR credit (refunds etc.), usable on future orders
 */
const UserSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: {
      type: String,
      required: true,
      unique: true,
      index: true,
      lowercase: true,
      trim: true,
      maxlength: 120,
    },
    phone: { type: String, trim: true, maxlength: 20 },
    whatsapp: { type: String, trim: true, maxlength: 20 },
    country: { type: String, trim: true, maxlength: 60 },
    city: { type: String, trim: true, maxlength: 60 },
    passwordHash: { type: String, required: true, select: false },
    // Google account id ("sub") for "Continue with Google"; set on first Google sign-in.
    googleId: { type: String, unique: true, sparse: true, select: false },
    // A "forgot password" link waiting to be used: only the hash of its secret (lib/auth/password-reset.js).
    passwordReset: { type: { _id: false, hash: String, expiresAt: Date }, select: false },
    role: { type: String, enum: ROLES, default: "BUYER", index: true },
    isActive: { type: Boolean, default: true },
    // Bumped to sign the user out everywhere (password change, account disabled).
    sessionVersion: { type: Number, default: 0 },
    storeName: { type: String, trim: true, maxlength: 80 },
    // Set when a SELLER account is created (also tells the role migration that this is a real seller).
    sellerSince: Date,
    // SELLERs: shipping for all their products (lib/shipping.js).
    shopShipping: { type: ShippingRuleSchema, default: undefined },
    // SELLERs: where Flip Baz sends their earnings (manual payouts).
    payoutAccount: {
      method: { type: String, enum: ["JAZZCASH", "EASYPAISA", "BANK_TRANSFER"] },
      accountTitle: { type: String, trim: true, maxlength: 80 },
      accountNumber: { type: String, trim: true, maxlength: 40 },
      bankName: { type: String, trim: true, maxlength: 80 },
    },
    // SELLER identity check (KYC). The photos are private uploads (owner + admins only).
    sellerVerification: {
      status: { type: String, enum: SELLER_VERIFICATION_STATUSES },
      idType: { type: String, enum: Object.keys(SELLER_ID_TYPES) },
      idNumber: { type: String, trim: true, maxlength: 30 },
      idFront: String,
      idBack: String,
      // Older accounts gave their CNIC at sign-up.
      cnicNumber: { type: String, trim: true, maxlength: 15 },
      cnicFront: String,
      cnicBack: String,
      selfie: String,
      // The random pose the seller was asked for (e.g. "hold up two fingers"), so the admin can check it was live.
      selfieChallenge: { type: String, maxlength: 80 },
      submittedAt: Date,
      reviewedAt: Date,
      reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      note: { type: String, trim: true, maxlength: 500 },
    },
    sellingPlatforms: { type: [String], default: [] },
    onboarding: {
      sellingAccountAt: Date,
      firstListingAt: Date,
    },
    balance: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const User = defineModel("User", UserSchema);
export default User;
