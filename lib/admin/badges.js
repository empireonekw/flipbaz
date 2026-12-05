import "server-only";
import { cache } from "react";
import { connectDB } from "@/lib/db";
import { ContactMessage, Payment, Product, ProductRequest, ServiceRequest, User } from "@/lib/models";
import { adminUnreadTotal } from "@/lib/chat";
import { countSellersDue } from "@/lib/payouts";

/**
 * Counts of things waiting for an admin, for the sidebar badges and the
 * "needs you" card. Memoised per request (the layout uses it twice).
 * @returns {Promise<{ payments: number, paymentsAmount: number, requests: number, services: number, messages: number, chats: number, sellers: number, reviews: number, payouts: number }>}
 *   sellers = seller verifications (CNIC + selfie) waiting for review
 */
export const getAdminBadges = cache(async () => {
  await connectDB();
  const [pay, requests, services, messages, chats, sellers, reviews, payouts] = await Promise.all([
    Payment.aggregate([{ $match: { status: "PENDING" } }, { $group: { _id: null, n: { $sum: 1 }, amount: { $sum: "$amount" } } }]),
    ProductRequest.countDocuments({ status: { $in: ["OPEN", "REVIEWING"] } }),
    ServiceRequest.countDocuments({ status: "SUBMITTED" }),
    ContactMessage.countDocuments({ read: false }),
    adminUnreadTotal(),
    User.countDocuments({ role: "SELLER", "sellerVerification.status": "PENDING" }),
    Product.countDocuments({ seller: { $ne: null }, reviewStatus: "PENDING" }),
    countSellersDue(),
  ]);
  return { payments: pay[0]?.n ?? 0, paymentsAmount: pay[0]?.amount ?? 0, requests, services, messages, chats, sellers, reviews, payouts };
});
