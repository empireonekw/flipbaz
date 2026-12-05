"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/dal";
import { AdminError } from "@/lib/admin/common";
import { markOrderRefunded, updateOrder } from "@/lib/admin/orders";
import { orderUpdateSchema } from "@/lib/validators/admin";
import { fieldErrors, formToObject } from "@/lib/validators/common";
import { logError } from "@/lib/security/log";

/**
 * Update an order's status / courier / tracking (admin only).
 * @param {Object} _prev
 * @param {FormData} formData
 */
export async function updateOrderAction(_prev, formData) {
  const admin = await requireAdmin();
  const raw = formToObject(formData);
  const parsed = orderUpdateSchema.safeParse(raw);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values: raw };

  try {
    await updateOrder({ ...parsed.data, adminId: admin.id });
  } catch (err) {
    if (err instanceof AdminError) return { error: err.message, values: raw };
    logError("admin-order-update", err);
    return { error: "Something went wrong. Please try again.", values: raw };
  }
  revalidatePath(`/admin/orders/${parsed.data.orderId}`);
  revalidatePath("/admin/orders");
  return { ok: "Order updated." };
}

/**
 * Record that a cancelled, already-paid order has been refunded to the buyer.
 * @param {Object} _prev
 * @param {FormData} formData  { orderId, note }
 */
export async function markRefundedAction(_prev, formData) {
  const admin = await requireAdmin();
  const orderId = String(formData.get("orderId") ?? "");
  const note = String(formData.get("note") ?? "").slice(0, 300);
  if (!/^[a-f0-9]{24}$/i.test(orderId)) return { error: "Invalid request." };
  try {
    await markOrderRefunded({ orderId, note, adminId: admin.id });
  } catch (err) {
    if (err instanceof AdminError) return { error: err.message };
    logError("admin-order-refund", err);
    return { error: "Something went wrong. Please try again." };
  }
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/admin/orders");
  return { ok: "Marked as refunded. The buyer has been told." };
}
