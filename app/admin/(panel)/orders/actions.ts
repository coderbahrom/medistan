"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { orders } from "@/db/schema";
import { requireAdmin } from "@/lib/admin";
import { notifyOrderStatus } from "@/lib/order-emails";
import { isCarrier, isOrderStatus } from "@/lib/order-shared";
import { paypalEnabled } from "@/lib/paypal";
import { settlePaypalPayment } from "@/lib/paypal-payments";
import { parsePriceToCents } from "@/lib/variants";

export type UpdateOrderState =
  | { status: "idle" }
  | { status: "saved"; at: number }
  | {
      status: "error";
      message: string;
      /** What was typed, so the form can show it again instead of resetting. */
      values: { status: string; shipping: string; carrier: string; trackingNumber: string };
    };

/** Sets an order's status, shipping cost, courier and tracking number. */
export async function updateOrder(
  _previous: UpdateOrderState,
  formData: FormData
): Promise<UpdateOrderState> {
  await requireAdmin();

  const orderId = String(formData.get("orderId") ?? "");
  const status = String(formData.get("status") ?? "");
  const carrier = String(formData.get("carrier") ?? "");
  const trackingNumber = String(formData.get("trackingNumber") ?? "").trim().slice(0, 100);
  const shipping = String(formData.get("shipping") ?? "");
  const shippingCents = parsePriceToCents(shipping);

  const fail = (message: string): UpdateOrderState => ({
    status: "error",
    message,
    values: { status, shipping, carrier, trackingNumber },
  });

  if (!orderId || !isOrderStatus(status)) return fail("Choose a status.");
  if (carrier && !isCarrier(carrier)) return fail("Unknown courier.");
  if (shippingCents === undefined) {
    return fail("Shipping cost must be a number such as 35 or 35.50, or empty.");
  }
  if (trackingNumber && !carrier) return fail("Choose the courier for this tracking number.");
  // Confirming emails the buyer the amount to pay, so it has to be complete.
  if (status === "confirmed" && shippingCents === null) {
    return fail("Enter the shipping cost first (0 if shipping is free): the buyer is sent the total to pay.");
  }

  const db = getDb();
  const [current] = await db
    .select({ status: orders.status, paidAt: orders.paidAt, shippedAt: orders.shippedAt, deliveredAt: orders.deliveredAt })
    .from(orders)
    .where(eq(orders.id, orderId));
  if (!current) return fail("Order not found.");

  const now = new Date();
  await db
    .update(orders)
    .set({
      status,
      shippingCents,
      carrier: carrier || null,
      trackingNumber: trackingNumber || null,
      // Stamped the first time the order reaches each stage, and kept after.
      paidAt: current.paidAt ?? (status === "paid" || status === "shipped" || status === "delivered" ? now : null),
      shippedAt: current.shippedAt ?? (status === "shipped" || status === "delivered" ? now : null),
      deliveredAt: current.deliveredAt ?? (status === "delivered" ? now : null),
    })
    .where(eq(orders.id, orderId));

  // The buyer hears about a change of status, not about every edit.
  if (status !== current.status) after(() => notifyOrderStatus(orderId));

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
  return { status: "saved", at: Date.now() };
}

/** Asks PayPal where a held payment stands, and marks the order paid if it has completed. */
export async function checkPaypalPayment(formData: FormData): Promise<void> {
  await requireAdmin();
  const orderId = String(formData.get("orderId") ?? "");
  if (!orderId || !paypalEnabled()) return;
  await settlePaypalPayment(orderId);
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
}
