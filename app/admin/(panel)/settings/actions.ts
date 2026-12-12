"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import { PAYMENT_INSTRUCTIONS_MAX, setPaymentInstructions } from "@/lib/settings";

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
