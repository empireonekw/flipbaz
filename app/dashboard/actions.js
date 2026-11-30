"use server";

import { revalidatePath } from "next/cache";
import { requireSeller } from "@/lib/auth/dal";
import { MANUAL_STEPS, setLaunchStep } from "@/lib/seller";
import { connectDB } from "@/lib/db";
import { markAllNotificationsRead } from "@/lib/notifications";
import { LIMITS } from "@/lib/security/config";
import { checkLimit } from "@/lib/security/guard";

/**
 * Tick or untick a self-reported launch-checklist step.
 * @param {Object} _prev
 * @param {FormData} formData  { step, done: "true"|"false" }
 */
export async function setLaunchStepAction(_prev, formData) {
  const seller = await requireSeller();
  const limited = checkLimit("dashtoggle", seller.id, LIMITS.dashboardToggle);
  if (limited) return { error: limited.message };
  const step = String(formData.get("step") ?? "");
  if (!MANUAL_STEPS.includes(step)) return { error: "Unknown step." };
  await setLaunchStep(seller.id, step, formData.get("done") === "true");
  revalidatePath("/dashboard");
  return { ok: true };
}

/** Mark every update as read. */
export async function markUpdatesReadAction() {
  const seller = await requireSeller();
  if (checkLimit("dashtoggle", seller.id, LIMITS.dashboardToggle)) return { ok: false };
  await connectDB();
  await markAllNotificationsRead(seller.id);
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}
