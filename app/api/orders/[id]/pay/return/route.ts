import { eq } from "drizzle-orm";
import { hasLocale } from "@/app/[lang]/dictionaries";
import { getDb } from "@/db";
import { orders } from "@/db/schema";
import { ACCOUNTS_ENABLED } from "@/lib/accounts";
import { siteOrigin } from "@/lib/email";
import { settlePaypalPayment, type PaymentOutcome } from "@/lib/paypal-payments";

export const dynamic = "force-dynamic";

/**
 * Where PayPal sends the buyer after they approve a payment. The money is taken
 * here, then the buyer goes on to their order page.
 *
 * No session is needed: the checkout to capture is the one recorded on the
 * order, and capturing only does what the buyer approved at PayPal. The order
 * page that follows is still for its owner alone.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!ACCOUNTS_ENABLED) return new Response(null, { status: 404 });
  const { id } = await params;

  const [order] = await getDb()
    .select({ locale: orders.locale, status: orders.status, paypalOrderId: orders.paypalOrderId })
    .from(orders)
    .where(eq(orders.id, id));
  if (!order) return Response.redirect(`${siteOrigin()}/`, 303);

  // PayPal names the checkout it is returning from. One that was replaced by a
  // newer start is left alone: its amount may be out of date. Unless the order
  // has been paid since, nothing was taken for it.
  const returning = new URL(request.url).searchParams.get("token");
  const replaced = Boolean(returning && order.paypalOrderId && returning !== order.paypalOrderId);
  const alreadyPaid = order.status === "paid" || order.status === "shipped" || order.status === "delivered";
  const outcome: PaymentOutcome = alreadyPaid ? "paid" : replaced ? "failed" : await settlePaypalPayment(id);

  const lang = hasLocale(order.locale) ? order.locale : "en";
  return Response.redirect(`${siteOrigin()}/${lang}/account/orders/${id}?payment=${outcome}`, 303);
}
