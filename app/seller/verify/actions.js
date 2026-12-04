"use server";

import { revalidatePath } from "next/cache";
import { requireSeller } from "@/lib/auth/dal";
import { submitVerification, UploadError, VerificationError } from "@/lib/seller-verification";
import { cnicNumber } from "@/lib/validators/auth";
import { LIMITS } from "@/lib/security/config";
import { checkLimit } from "@/lib/security/guard";
import { GENERIC_ERROR, logError } from "@/lib/security/log";

/**
 * Send the live selfie (plus CNIC photos again after a rejection) for review.
 * Fields: selfie, selfieChallenge, and when asked: cnicNumber, cnicFront, cnicBack.
 * @param {Object} _prev
 * @param {FormData} formData
 * @returns {Promise<{ ok?: boolean, error?: string, errors?: Record<string, string> }>}
 */
export async function submitVerificationAction(_prev, formData) {
  const seller = await requireSeller("/seller/verify", { allowUnverified: true });
  const limited = checkLimit("seller-verify", seller.id, LIMITS.paymentSubmit);
  if (limited) return { error: limited.message };

  const parsedCnic = cnicNumber.safeParse(String(formData.get("cnicNumber") ?? ""));
  if (!parsedCnic.success) return { errors: { cnicNumber: parsedCnic.error.issues[0]?.message ?? "Check the CNIC number" } };

  try {
    await submitVerification(seller.id, {
      selfie: formData.get("selfie"),
      selfieChallenge: String(formData.get("selfieChallenge") ?? ""),
      cnicFront: formData.get("cnicFront"),
      cnicBack: formData.get("cnicBack"),
      cnicNumber: parsedCnic.data,
    });
  } catch (err) {
    if (err instanceof VerificationError || err instanceof UploadError) return { error: err.message };
    logError("seller-verify", err);
    return { error: GENERIC_ERROR };
  }
  revalidatePath("/seller/verify");
  return { ok: true };
}
