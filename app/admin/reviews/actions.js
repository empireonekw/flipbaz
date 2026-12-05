"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/dal";
import { AdminError } from "@/lib/admin/common";
import { reviewProduct } from "@/lib/admin/products";
import { logError } from "@/lib/security/log";

const schema = z.object({
  productId: z.string().regex(/^[a-f0-9]{24}$/i),
  decision: z.enum(["approve", "reject"]),
  note: z.string().trim().max(500).optional().default(""),
});

/**
 * Admin approves (goes live for buyers) or rejects (with a reason) a seller's
 * product. The seller is notified either way.
 * @param {Object} _prev
 * @param {FormData} formData
 * @returns {Promise<{ ok?: string, error?: string }>}
 */
export async function reviewProductAction(_prev, formData) {
  const admin = await requireAdmin();
  const parsed = schema.safeParse({
    productId: formData.get("productId"),
    decision: formData.get("decision"),
    note: formData.get("note") ?? "",
  });
  if (!parsed.success) return { error: "Invalid request." };
  const { productId, decision, note } = parsed.data;
  try {
    await reviewProduct({ id: productId, approve: decision === "approve", note, adminId: admin.id });
  } catch (err) {
    if (err instanceof AdminError) return { error: err.message };
    logError("product-review", err);
    return { error: "Something went wrong. Please try again." };
  }
  revalidatePath("/admin", "layout");
  revalidatePath("/catalog");
  revalidatePath("/dashboard/catalog");
  return { ok: decision === "approve" ? "Approved. It's live for buyers." : "Sent back to the seller with your note." };
}
