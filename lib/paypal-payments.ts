import "server-only";
import { after } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { orders } from "@/db/schema";
import { notifyOrderStatus, notifyPaypalPayment } from "@/lib/order-emails";
import { capturePaypalCheckout, getPaypalCheckout, type PaypalCapture } from "@/lib/paypal";

/**
 * - paid: the money arrived and the order is marked paid.
 * - pending: PayPal holds the payment (a review, an eCheck) or it needs a person
 *   to look at it; the buyer must not pay again.
 * - failed: nothing was taken — declined, never approved, or the order cannot be paid.
 * - changed: the order's total moved after the checkout was started; nothing was taken.
 * - unclear: PayPal could not be asked. The payment may or may not have gone through.
 */
export type PaymentOutcome = "paid" | "pending" | "failed" | "changed" | "unclear";

export function isPaymentOutcome(value: string | undefined): value is PaymentOutcome {
  return value === "paid" || value === "pending" || value === "failed" || value === "changed" || value === "unclear";
}

/**
 * Brings an order in line with what PayPal says about its checkout: captures a
 * payment the buyer approved, or reads one already captured, and marks the
 * order paid. Safe to call any number of times, from the buyer's return, a
 * second click on "Pay" or an admin's check.
 */
export async function settlePaypalPayment(orderId: string): Promise<PaymentOutcome> {
  const db = getDb();
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId));
  if (!order) return "failed";
  if (order.status === "paid" || order.status === "shipped" || order.status === "delivered") return "paid";
  if (!order.paypalOrderId) return "failed";

  // Money already taken is followed up whatever happened to the order since.
  const taken = order.paypalCaptureId !== null;
  if (!taken) {
    // Not confirmed, or cancelled: there is nothing to pay.
    if (order.status !== "confirmed" || order.shippingCents === null) return "failed";
    // The checkout was started for a different total; the buyer starts again.
    if (order.paypalAmountCents !== order.subtotalCents + order.shippingCents) return "changed";
  }

  let capture: PaypalCapture;
  try {
    const checkout = await getPaypalCheckout(order.paypalOrderId);
    if (checkout.capture) {
      capture = checkout.capture;
    } else if (checkout.status === "APPROVED") {
      const result = await capturePaypalCheckout(order.paypalOrderId);
      if (result.kind !== "captured") return "failed";
      capture = result.capture;
    } else {
      return "failed";
    }
  } catch (error) {
    console.error(`[paypal] order ${orderId}: could not settle`, error);
    return "unclear";
  }

  if (capture.status === "DECLINED" || capture.status === "FAILED") return "failed";

  // The capture has to be for this order and for the amount the checkout was started for.
  const matches =
    capture.currency === "USD" &&
    capture.amountCents !== null &&
    capture.amountCents === order.paypalAmountCents &&
    (capture.customId === null || capture.customId === order.id);

  if (capture.status === "COMPLETED" && matches && order.status === "confirmed") {
    const [updated] = await db
      .update(orders)
      .set({ status: "paid", paidAt: new Date(), paypalCaptureId: capture.id, paypalCaptureStatus: "COMPLETED" })
      // Only from "confirmed": two returns at once mark it paid, and email, once.
      .where(and(eq(orders.id, orderId), eq(orders.status, "confirmed")))
      .returning({ id: orders.id });
    if (updated) {
      after(async () => {
        await notifyOrderStatus(orderId);
        await notifyPaypalPayment(orderId);
      });
    }
    return "paid";
  }

  // Held by PayPal, or taken but not as expected (another amount, or the order
  // was cancelled meanwhile): a person decides. Medistan is told once.
  const state = capture.status === "COMPLETED" ? "REVIEW" : "PENDING";
  if (order.paypalCaptureId !== capture.id || order.paypalCaptureStatus !== state) {
    await db
      .update(orders)
      .set({ paypalCaptureId: capture.id, paypalCaptureStatus: state })
      .where(eq(orders.id, orderId));
    after(() => notifyPaypalPayment(orderId));
  }
  return "pending";
}
