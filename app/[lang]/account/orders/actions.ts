"use server";

import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { hasLocale } from "@/app/[lang]/dictionaries";
import { getDb } from "@/db";
import { orders } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { siteOrigin } from "@/lib/email";
import { formatOrderNumber } from "@/lib/order-shared";
import { createPaypalCheckout, paypalEnabled } from "@/lib/paypal";
import { settlePaypalPayment } from "@/lib/paypal-payments";

/**
 * "Pay with PayPal" on a confirmed order: starts a checkout for the order's
 * total and sends the buyer to PayPal. The amount comes from the order in the
 * database, never from the form.
 */
export async function payWithPaypal(formData: FormData): Promise<void> {
  const langField = String(formData.get("lang") ?? "");
  const lang = hasLocale(langField) ? langField : "en";
  const orderId = String(formData.get("orderId") ?? "");

  const user = await getSessionUser();
  if (!user) redirect(`/${lang}/login`);

  const db = getDb();
  const mine = and(eq(orders.id, orderId), eq(orders.userId, user.id));
  const [order] = await db.select().from(orders).where(mine);
  if (!order) redirect(`/${lang}/account/orders`);

  const page = `/${lang}/account/orders/${order.id}`;
  if (!paypalEnabled()) redirect(`${page}?payment=failed`);

  // A checkout was started before. If it was paid, or might have been, the
  // buyer must not be sent to pay a second time.
  if (order.paypalOrderId) {
    const outcome = await settlePaypalPayment(order.id);
    if (outcome === "paid" || outcome === "pending" || outcome === "unclear") redirect(`${page}?payment=${outcome}`);
  }

  if (order.status !== "confirmed" || order.shippingCents === null) redirect(`${page}?payment=failed`);
  // Waiting for stock: the page does not offer payment, and neither does this.
  if (order.delayUntil !== null) redirect(page);
  const totalCents = order.subtotalCents + order.shippingCents;

  let approveUrl: string;
  try {
    const checkout = await createPaypalCheckout({
      orderId: order.id,
      orderNumber: formatOrderNumber(order.number),
      totalCents,
      returnUrl: `${siteOrigin()}/api/orders/${order.id}/pay/return`,
      // Back to the order, where the button still is.
      cancelUrl: `${siteOrigin()}${page}`,
    });
    await db
      .update(orders)
      .set({ paypalOrderId: checkout.id, paypalAmountCents: totalCents })
      .where(and(mine, eq(orders.status, "confirmed")));
    approveUrl = checkout.approveUrl;
  } catch (error) {
    console.error(`[paypal] order ${order.id}: could not start a checkout`, error);
    redirect(`${page}?payment=failed`);
  }
  redirect(approveUrl);
}
