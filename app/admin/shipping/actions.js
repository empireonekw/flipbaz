"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/dal";
import { setShippingFees } from "@/lib/settings";
import { saveShopShipping } from "@/lib/shipping-rules";
import { SHIPPING_ZONES } from "@/lib/shipping";
import { parseShipping, zoneFeesSchema } from "@/lib/validators/shipping";
import { fieldErrors } from "@/lib/validators/common";
import { GENERIC_ERROR, logError } from "@/lib/security/log";

/** Save the normal shipping price of every zone. */
export async function saveZoneFeesAction(_prev, formData) {
  await requireAdmin();
  const values = Object.fromEntries(Object.keys(SHIPPING_ZONES).map((k) => [k, String(formData.get(k) ?? "")]));
  const parsed = zoneFeesSchema.safeParse(values);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values };
  try {
    await setShippingFees(parsed.data);
  } catch (err) {
    logError("save-shipping-prices", err);
    return { error: GENERIC_ERROR, values };
  }
  revalidatePath("/", "layout");
  return { ok: "Saved. New orders use these prices." };
}

/** Change a seller's shop shipping for them. */
export async function saveSellerShippingAction(_prev, formData) {
  await requireAdmin();
  const sellerId = String(formData.get("sellerId") ?? "");
  if (!/^[a-f0-9]{24}$/i.test(sellerId)) return { error: "Seller not found." };
  const { rule, errors } = parseShipping(formData);
  if (errors) return { errors };
  if (!rule) return { error: GENERIC_ERROR };
  try {
    if (!(await saveShopShipping(sellerId, rule))) return { error: "Seller not found." };
  } catch (err) {
    logError("save-seller-shipping", err);
    return { error: GENERIC_ERROR };
  }
  revalidatePath("/", "layout");
  return { ok: "Saved." };
}
