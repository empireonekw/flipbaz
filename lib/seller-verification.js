import "server-only";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models";
import { serialize } from "@/lib/serialize";
import { notify } from "@/lib/notifications";
import { UploadError, deleteStoredFile, saveImage } from "@/lib/storage";

/**
 * SELLER identity check: CNIC number + front/back photos (at sign-up) and a
 * live selfie taken with the camera on /seller/verify. An admin then approves
 * or rejects it (Admin → Sellers). Only APPROVED sellers reach their dashboard
 * (`requireSeller` in lib/auth/dal.js).
 *
 * Status flow: SELFIE_NEEDED → PENDING → APPROVED, or REJECTED (with a reason)
 * → the seller sends new photos + a new selfie → PENDING again.
 */

/** Error whose message is safe to show the seller. */
export class VerificationError extends Error {}

/**
 * Poses for the live selfie. One is picked at random per visit, so an old
 * photo from the phone's gallery is unlikely to match what we asked for.
 */
export const SELFIE_CHALLENGES = Object.freeze([
  "Hold up two fingers next to your face",
  "Hold up three fingers next to your face",
  "Give a thumbs up next to your face",
  "Touch your right ear with your hand",
  "Touch your left ear with your hand",
  "Put one hand on your forehead",
]);

/** A random challenge for a new selfie. */
export function pickSelfieChallenge() {
  return SELFIE_CHALLENGES[Math.floor(Math.random() * SELFIE_CHALLENGES.length)];
}

const isFile = (f) => f && typeof f.arrayBuffer === "function" && f.size > 0;

/**
 * The seller's own verification, for /seller/verify (never other accounts').
 * @param {string} userId
 */
export async function getMyVerification(userId) {
  await connectDB();
  const u = await User.findById(userId).select("storeName sellerVerification").lean();
  const v = u?.sellerVerification ?? {};
  return serialize({
    status: v.status ?? "SELFIE_NEEDED",
    cnicNumber: v.cnicNumber ?? "",
    hasCnicPhotos: Boolean(v.cnicFront && v.cnicBack),
    note: v.status === "REJECTED" ? (v.note ?? "") : "",
    submittedAt: v.submittedAt ?? null,
    storeName: u?.storeName ?? "",
  });
}

/**
 * Save the live selfie (and, after a rejection or if they're missing, new
 * CNIC photos) and send the check to the admins.
 *
 * @param {string} userId
 * @param {{ selfie: File, selfieChallenge: string, cnicFront?: File, cnicBack?: File, cnicNumber?: string }} input
 * @throws {VerificationError|UploadError}
 */
export async function submitVerification(userId, { selfie, selfieChallenge, cnicFront, cnicBack, cnicNumber }) {
  if (!SELFIE_CHALLENGES.includes(selfieChallenge)) throw new VerificationError("Please reload the page and take the selfie again.");
  await connectDB();
  const user = await User.findOne({ _id: userId, role: "SELLER" }).select("sellerVerification");
  if (!user) throw new VerificationError("Account not found.");
  const v = user.sellerVerification ?? {};
  const status = v.status ?? "SELFIE_NEEDED";
  if (status === "PENDING") throw new VerificationError("Your verification is already with our team.");
  if (status === "APPROVED") throw new VerificationError("Your account is already verified.");

  // After a rejection (or if photos are missing) the CNIC photos must be sent again.
  const needCnic = status === "REJECTED" || !v.cnicFront || !v.cnicBack;
  if (!isFile(selfie)) throw new VerificationError("Please take your live selfie first.");
  if (needCnic && (!isFile(cnicFront) || !isFile(cnicBack))) throw new VerificationError("Please add clear photos of the front and back of your CNIC.");
  if (needCnic && cnicNumber) {
    const clash = await User.exists({ _id: { $ne: user._id }, "sellerVerification.cnicNumber": cnicNumber });
    if (clash) throw new VerificationError("Another seller account already uses this CNIC. Please contact support.");
  }

  const saved = [];
  try {
    const selfieUrl = await saveImage(selfie, { folder: "kyc" });
    saved.push(selfieUrl);
    let front = v.cnicFront;
    let back = v.cnicBack;
    if (needCnic) {
      front = await saveImage(cnicFront, { folder: "kyc" });
      saved.push(front);
      back = await saveImage(cnicBack, { folder: "kyc" });
      saved.push(back);
    }
    const old = [v.selfie, ...(needCnic ? [v.cnicFront, v.cnicBack] : [])].filter(Boolean);
    user.sellerVerification = {
      status: "PENDING",
      cnicNumber: (needCnic && cnicNumber) || v.cnicNumber,
      cnicFront: front,
      cnicBack: back,
      selfie: selfieUrl,
      selfieChallenge,
      submittedAt: new Date(),
    };
    await user.save();
    await Promise.all(old.map(deleteStoredFile));
  } catch (err) {
    await Promise.all(saved.map(deleteStoredFile));
    throw err;
  }
}

/**
 * Sellers waiting for review, oldest first (Admin → Sellers).
 */
export async function countPendingVerifications() {
  await connectDB();
  return User.countDocuments({ role: "SELLER", "sellerVerification.status": "PENDING" });
}

/**
 * One seller's verification for the admin review page.
 * @param {string} userId
 */
export async function getVerificationForAdmin(userId) {
  if (!mongoose.isValidObjectId(userId)) return null;
  await connectDB();
  const u = await User.findOne({ _id: userId, role: "SELLER" })
    .select("name email phone whatsapp city storeName isActive createdAt sellerVerification")
    .populate("sellerVerification.reviewedBy", "name")
    .lean();
  return u ? serialize(u) : null;
}

/**
 * Approve or reject a seller's verification. Rejecting needs a reason, which
 * the seller sees on /seller/verify; approving opens their dashboard.
 *
 * @param {{ userId: string, approve: boolean, note?: string, adminId: string }} input
 * @throws {VerificationError}
 */
export async function reviewVerification({ userId, approve, note, adminId }) {
  if (!mongoose.isValidObjectId(userId)) throw new VerificationError("Seller not found.");
  if (!approve && !note?.trim()) throw new VerificationError("Write the reason, so the seller knows what to fix.");
  await connectDB();
  const res = await User.updateOne(
    { _id: userId, role: "SELLER", "sellerVerification.status": "PENDING" },
    {
      $set: {
        "sellerVerification.status": approve ? "APPROVED" : "REJECTED",
        "sellerVerification.reviewedAt": new Date(),
        "sellerVerification.reviewedBy": adminId,
        "sellerVerification.note": note?.trim() || undefined,
      },
    }
  );
  if (!res.modifiedCount) throw new VerificationError("This verification was already reviewed, or the seller hasn't sent it yet.");
  await notify(String(userId), approve
    ? { type: "GENERAL", title: "You're verified", body: "Your seller account is approved. Add your products and start selling.", href: "/seller" }
    : { type: "GENERAL", title: "Verification needs another try", body: `Reason: ${note.trim()}`, href: "/seller/verify" });
}

export { UploadError };
