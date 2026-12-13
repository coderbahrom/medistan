"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import { MINIMUM_ORDER_MAX_CENTS, PAYMENT_INSTRUCTIONS_MAX, setMinimumOrderCents, setPaymentInstructions } from "@/lib/settings";
import { parsePriceToCents } from "@/lib/variants";

export type SettingsState =
  | { status: "idle" }
  | { status: "saved"; at: number }
  | { status: "error"; message: string; value: string };

export async function savePaymentInstructions(_previous: SettingsState, formData: FormData): Promise<SettingsState> {
  await requireAdmin();

  // Line breaks are kept: bank details read as a list.
  const value = String(formData.get("paymentInstructions") ?? "").replace(/\r\n/g, "\n").trim();
  if (value.length > PAYMENT_INSTRUCTIONS_MAX) {
    return { status: "error", message: `Keep it under ${PAYMENT_INSTRUCTIONS_MAX} characters.`, value };
  }

  await setPaymentInstructions(value);
  revalidatePath("/admin/settings");
  revalidatePath("/admin/orders", "layout");
  return { status: "saved", at: Date.now() };
}

/** The smallest order buyers can place, in dollars; empty or 0 turns the minimum off. */
export async function saveMinimumOrder(_previous: SettingsState, formData: FormData): Promise<SettingsState> {
  await requireAdmin();

  const value = String(formData.get("minimumOrder") ?? "").trim();
  const cents = parsePriceToCents(value);
  if (cents === undefined) return { status: "error", message: "Enter an amount in dollars, such as 500, or 0 for no minimum.", value };
  if ((cents ?? 0) > MINIMUM_ORDER_MAX_CENTS) return { status: "error", message: "That is too high. Check the amount.", value };

  await setMinimumOrderCents(cents ?? 0);
  revalidatePath("/admin/settings");
  return { status: "saved", at: Date.now() };
}
