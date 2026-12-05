"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/dal";
import { PayoutError, markSellerPaid } from "@/lib/payouts";
import { formatPKR } from "@/lib/format";
import { logError } from "@/lib/security/log";

/**
 * Record that everything currently payable to a seller has been sent.
 * @param {Object} _prev
 * @param {FormData} formData  { sellerId, reference, note }
 */
export async function markSellerPaidAction(_prev, formData) {
  const admin = await requireAdmin();
  const sellerId = String(formData.get("sellerId") ?? "");
  const reference = String(formData.get("reference") ?? "");
  const note = String(formData.get("note") ?? "");
  try {
    const r = await markSellerPaid({ sellerId, reference, note, adminId: admin.id });
    revalidatePath("/admin", "layout");
    return { ok: `Recorded: ${formatPKR(r.amount)} for ${r.orders} ${r.orders === 1 ? "order" : "orders"}. The seller has been told.` };
  } catch (err) {
    if (err instanceof PayoutError) return { error: err.message };
    logError("seller-payout", err);
    return { error: "Something went wrong. Please try again." };
  }
}
