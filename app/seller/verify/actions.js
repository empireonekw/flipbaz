"use server";

import { revalidatePath } from "next/cache";
import { requireSeller } from "@/lib/auth/dal";
import { submitVerification, UploadError, VerificationError } from "@/lib/seller-verification";
import { LIMITS } from "@/lib/security/config";
import { checkLimit } from "@/lib/security/guard";
import { GENERIC_ERROR, logError } from "@/lib/security/log";

/**
 * Send the ID photos and live selfie for review.
 * Fields: selfie, selfieChallenge, and when asked: idType, idNumber, idFront, idBack.
 * @param {Object} _prev
 * @param {FormData} formData
 * @returns {Promise<{ ok?: boolean, error?: string, errors?: Record<string, string> }>}
 */
export async function submitVerificationAction(_prev, formData) {
  const seller = await requireSeller("/seller/verify");
  const limited = checkLimit("seller-verify", seller.id, LIMITS.paymentSubmit);
  if (limited) return { error: limited.message };

  try {
    await submitVerification(seller.id, {
      selfie: formData.get("selfie"),
      selfieChallenge: String(formData.get("selfieChallenge") ?? ""),
      idType: String(formData.get("idType") ?? ""),
      idNumber: String(formData.get("idNumber") ?? "").slice(0, 40),
      idFront: formData.get("idFront"),
      idBack: formData.get("idBack"),
    });
  } catch (err) {
    if (err instanceof VerificationError || err instanceof UploadError) return { error: err.message };
    logError("seller-verify", err);
    return { error: GENERIC_ERROR };
  }
  revalidatePath("/seller/verify");
  return { ok: true };
}
