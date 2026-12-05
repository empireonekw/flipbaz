import "server-only";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models";
import { SELLER_ID_TYPES } from "@/lib/models/constants";
import { serialize } from "@/lib/serialize";
import { notify } from "@/lib/notifications";
import { UploadError, deleteStoredFile, saveImage } from "@/lib/storage";

/**
 * SELLER identity check, done before the first listing (sign-up no longer asks
 * for it): an ID document (CNIC, driving licence or passport; front + back,
 * passport photo page only) and a live selfie taken with the camera on
 * /seller/verify. An admin then approves or rejects it (Admin → Sellers).
 * Unverified sellers can use their dashboard but can't add or edit products
 * (`requireSeller(..., { requireVerified: true })` in lib/auth/dal.js).
 *
 * Status flow: NOT_STARTED → PENDING → APPROVED, or REJECTED (with a reason)
 * → the seller sends new photos + a new selfie → PENDING again. Older sellers
 * who gave their CNIC at sign-up are SELFIE_NEEDED: they only add the selfie.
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

/** Does this ID type need a photo of the back? */
const needsBack = (idType) => SELLER_ID_TYPES[idType]?.back !== false;

/**
 * Check an ID number for its type and return it tidied (CNIC as 12345-1234567-1).
 * @param {string} idType
 * @param {string} raw
 * @returns {string}
 * @throws {VerificationError}
 */
export function normalizeIdNumber(idType, raw) {
  const s = String(raw ?? "").trim().toUpperCase();
  if (idType === "CNIC") {
    const d = s.replace(/[\s-]/g, "");
    if (!/^\d{13}$/.test(d)) throw new VerificationError("Enter the 13-digit CNIC number, e.g. 12345-1234567-1.");
    return `${d.slice(0, 5)}-${d.slice(5, 12)}-${d.slice(12)}`;
  }
  const t = s.replace(/\s+/g, "");
  if (!/^[A-Z0-9/-]{5,30}$/.test(t)) {
    throw new VerificationError(idType === "PASSPORT" ? "Enter your passport number as printed on it." : "Enter your licence number as printed on it.");
  }
  return t;
}

/**
 * The seller's own verification, for /seller/verify (never other accounts').
 * @param {string} userId
 */
export async function getMyVerification(userId) {
  await connectDB();
  const u = await User.findById(userId).select("storeName sellerVerification").lean();
  const v = u?.sellerVerification ?? {};
  // Older sign-ups sent CNIC photos already; they only need the selfie (unless rejected).
  const hasLegacyCnic = Boolean(v.cnicFront && v.cnicBack);
  return serialize({
    status: v.status ?? "NOT_STARTED",
    needId: v.status === "REJECTED" || !(v.idFront || hasLegacyCnic),
    idType: v.idType ?? "CNIC",
    idNumber: v.idNumber ?? v.cnicNumber ?? "",
    note: v.status === "REJECTED" ? (v.note ?? "") : "",
    submittedAt: v.submittedAt ?? null,
    storeName: u?.storeName ?? "",
  });
}

/**
 * Save the ID photos (unless an older sign-up already sent its CNIC) and the
 * live selfie, and send the check to the admins.
 *
 * @param {string} userId
 * @param {{ selfie: File, selfieChallenge: string, idType?: string, idNumber?: string, idFront?: File, idBack?: File }} input
 * @throws {VerificationError|UploadError}
 */
export async function submitVerification(userId, { selfie, selfieChallenge, idType, idNumber, idFront, idBack }) {
  if (!SELFIE_CHALLENGES.includes(selfieChallenge)) throw new VerificationError("Please reload the page and take the selfie again.");
  await connectDB();
  const user = await User.findOne({ _id: userId, role: "SELLER" }).select("sellerVerification");
  if (!user) throw new VerificationError("Account not found.");
  const v = user.sellerVerification ?? {};
  const status = v.status ?? "NOT_STARTED";
  if (status === "PENDING") throw new VerificationError("Your verification is already with our team.");
  if (status === "APPROVED") throw new VerificationError("Your account is already verified.");

  const hasLegacyCnic = Boolean(v.cnicFront && v.cnicBack);
  const needId = status === "REJECTED" || !(v.idFront || hasLegacyCnic);
  let id = null;
  if (needId) {
    if (!SELLER_ID_TYPES[idType]) throw new VerificationError("Choose the ID you're using: CNIC, driving licence or passport.");
    const number = normalizeIdNumber(idType, idNumber);
    const label = SELLER_ID_TYPES[idType].label;
    if (!isFile(idFront)) throw new VerificationError(idType === "PASSPORT" ? "Add a clear photo of your passport's photo page." : `Add a clear photo of the front of your ${label}.`);
    if (needsBack(idType) && !isFile(idBack)) throw new VerificationError(`Add a clear photo of the back of your ${label}.`);
    const clash = await User.exists({
      _id: { $ne: user._id },
      $or: [{ "sellerVerification.idType": idType, "sellerVerification.idNumber": number }, ...(idType === "CNIC" ? [{ "sellerVerification.cnicNumber": number }] : [])],
    });
    if (clash) throw new VerificationError(`Another seller account already uses this ${label}. Please contact support.`);
    id = { idType, number };
  }
  if (!isFile(selfie)) throw new VerificationError("Please take your live selfie first.");

  const saved = [];
  try {
    const selfieUrl = await saveImage(selfie, { folder: "kyc" });
    saved.push(selfieUrl);
    const next = {
      status: "PENDING",
      idType: v.idType,
      idNumber: v.idNumber,
      idFront: v.idFront,
      idBack: v.idBack,
      cnicNumber: v.cnicNumber,
      cnicFront: v.cnicFront,
      cnicBack: v.cnicBack,
      selfie: selfieUrl,
      selfieChallenge,
      submittedAt: new Date(),
    };
    const old = [v.selfie];
    if (id) {
      next.idType = id.idType;
      next.idNumber = id.number;
      next.idFront = await saveImage(idFront, { folder: "kyc" });
      saved.push(next.idFront);
      next.idBack = needsBack(id.idType) ? await saveImage(idBack, { folder: "kyc" }) : undefined;
      if (next.idBack) saved.push(next.idBack);
      // New ID photos replace any earlier ones (including CNIC photos from an older sign-up).
      old.push(v.idFront, v.idBack, v.cnicFront, v.cnicBack);
      next.cnicFront = undefined;
      next.cnicBack = undefined;
      next.cnicNumber = id.idType === "CNIC" ? id.number : undefined;
    }
    user.sellerVerification = next;
    await user.save();
    await Promise.all(old.filter(Boolean).map(deleteStoredFile));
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
