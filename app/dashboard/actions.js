"use server";

import { revalidatePath } from "next/cache";
import { requireBuyer } from "@/lib/auth/dal";
import { MANUAL_STEPS, setLaunchStep } from "@/lib/buyer";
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
  const buyer = await requireBuyer();
  const limited = checkLimit("dashtoggle", buyer.id, LIMITS.dashboardToggle);
  if (limited) return { error: limited.message };
  const step = String(formData.get("step") ?? "");
  if (!MANUAL_STEPS.includes(step)) return { error: "Unknown step." };
  await setLaunchStep(buyer.id, step, formData.get("done") === "true");
  revalidatePath("/dashboard");
  return { ok: true };
}

/** Mark every update as read. */
export async function markUpdatesReadAction() {
  const buyer = await requireBuyer();
  if (checkLimit("dashtoggle", buyer.id, LIMITS.dashboardToggle)) return { ok: false };
  await connectDB();
  await markAllNotificationsRead(buyer.id);
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}
