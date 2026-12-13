import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DelayForm } from "@/components/admin/delay-form";
import { OrderForm } from "@/components/admin/order-form";
import { OrderPricesForm } from "@/components/admin/order-prices-form";
import { TestBadge } from "@/components/admin/test-badge";
import { OrderStatusBadge } from "@/components/store/order-status";
import { requireAdmin } from "@/lib/admin";
import { countryName } from "@/lib/countries";
import {
  ADMIN_STATUS_LABEL,
  canBeDelayed,
  dayFromNow,
  dayHasPassed,
  formatDay,
  formatOrderNumber,
  formatUsd,
} from "@/lib/order-shared";
import { getOrder, getOrderCustomer } from "@/lib/orders";
import { paypalEnabled } from "@/lib/paypal";
import { getPaymentInstructions } from "@/lib/settings";
import { centsToInput } from "@/lib/variants";
import { checkPaypalPayment } from "../actions";

export const metadata: Metadata = { title: "Order" };

/** The buyer's language, as the admin reads it. */
const LANGUAGE: Record<string, string> = { en: "English", ar: "Arabic", fr: "French", de: "German", ru: "Russian" };
export const dynamic = "force-dynamic";

export default async function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const found = await getOrder(id);
  if (!found) notFound();
  const { order, items } = found;
  const [customer, paymentInstructions] = await Promise.all([getOrderCustomer(order.userId), getPaymentInstructions()]);
  // Until the order is paid, confirming it is what tells the buyer how to pay.
  const paypal = paypalEnabled();
  const needsInstructions =
    !paypal && !paymentInstructions && (order.status === "pending" || order.status === "confirmed");
  const stamp = (date: Date) => `${date.toISOString().slice(0, 16).replace("T", " ")} UTC`;
  const delayUntil = canBeDelayed(order.status) ? order.delayUntil : null;
  const delayOverdue = delayUntil !== null && dayHasPassed(delayUntil);

  // Set before confirming, so for a new dealer order it comes first in the side column.
  const pricesFirst = order.dealer && order.status === "pending";
  const pricesCard = (order.status === "pending" || order.status === "confirmed") && (
    <div id="prices" className="scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="text-sm font-semibold">Agreed prices</h2>
      {order.status === "pending" ? (
        <>
          <p className="mb-4 mt-1 text-[11px] leading-relaxed text-slate-500">
            For a dealer, or anyone you agreed a price with: set the price of each unit here, then confirm the
            order. The buyer is sent the new total and pays that. Nothing is emailed when you save.
          </p>
          <OrderPricesForm
            orderId={order.id}
            lines={items.map((item) => ({
              id: item.id,
              name: item.productName,
              label: item.label,
              quantity: item.quantity,
              price: centsToInput(item.unitPriceCents),
              list: formatUsd(item.listUnitPriceCents ?? item.unitPriceCents),
              agreed: item.listUnitPriceCents !== null,
            }))}
          />
        </>
      ) : (
        <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
          This order is confirmed: the buyer has been sent the total. To change a price, set the status back to
          “New” above and save, change the prices here, then confirm again — the buyer is sent the new total.
        </p>
      )}
    </div>
  );

  return (
    <>
      <Link href="/admin/orders" className="text-xs font-medium text-slate-500 hover:text-slate-900">← All orders</Link>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <h1 className="font-serif text-3xl font-normal tracking-tight">{formatOrderNumber(order.number)}</h1>
        <OrderStatusBadge status={order.status} label={ADMIN_STATUS_LABEL[order.status]} />
        {order.dealer && (
          <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-semibold text-sky-900">Dealer</span>
        )}
        {customer?.test && <TestBadge className="px-2.5 text-xs" />}
      </div>
      <p className="mt-2 text-sm text-slate-600">Placed {stamp(order.createdAt)}</p>

      {order.dealer && order.status === "pending" && (
        <div className="mt-5 rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm leading-relaxed text-sky-950">
          <span className="font-semibold">Placed as a dealer — wants a special price.</span> They were asked to contact
          you on WhatsApp or by email. Once the price is agreed, set it under “Agreed prices”, then confirm the order:
          the buyer is sent that total and pays it.{" "}
          <a href="#prices" className="font-semibold whitespace-nowrap underline underline-offset-4">Agreed prices ↓</a>
        </div>
      )}

      {delayUntil && (
        <div
          className={`mt-5 rounded-2xl border p-4 text-sm leading-relaxed ${
            delayOverdue ? "border-red-200 bg-red-50 text-red-900" : "border-amber-200 bg-amber-50 text-amber-950"
          }`}
        >
          <span className="font-semibold">
            {delayOverdue ? "Stock was expected by " : "Waiting for stock — expected by "}
            {formatDay(delayUntil, "en-GB")}.
          </span>{" "}
          {delayOverdue
            ? "That date has passed and the buyer still sees the order as delayed. Send a new date, or remove the notice if the stock is in."
            : "The buyer sees this on the order."}
          {order.status !== "paid" && " Payment is on hold: the buyer is not asked to pay until the stock is in."}
          {order.delayNotifiedAt && <span className="opacity-75"> Buyer last emailed {stamp(order.delayNotifiedAt)}.</span>}{" "}
          <a href="#stock" className="font-semibold whitespace-nowrap underline underline-offset-4">
            Stock arrived, or a new date? ↓
          </a>
        </div>
      )}

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="rounded-2xl border border-slate-200 bg-white">
            <table className="w-full text-sm">
              <thead className="text-[10px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3 text-start font-semibold">Item</th>
                  <th className="px-5 py-3 text-start font-semibold">Model</th>
                  <th className="px-5 py-3 text-end font-semibold">Unit</th>
                  <th className="px-5 py-3 text-end font-semibold">Qty</th>
                  <th className="px-5 py-3 text-end font-semibold">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900">{item.productName}</div>
                      <div className="text-xs text-slate-500">{item.label}</div>
                      {delayUntil && item.outOfStock && (
                        <span className="mt-1 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                          Out of stock
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-500">{item.sku ?? "—"}</td>
                    <td className="px-5 py-3 text-end">
                      {item.listUnitPriceCents !== null && (
                        <div className="text-xs text-slate-400 line-through">{formatUsd(item.listUnitPriceCents)}</div>
                      )}
                      {formatUsd(item.unitPriceCents)}
                      {item.listUnitPriceCents !== null && (
                        <div className="text-[11px] font-semibold text-emerald-700">agreed</div>
                      )}
                    </td>
                    <td className="px-5 py-3 text-end">{item.quantity}</td>
                    <td className="px-5 py-3 text-end font-medium">{formatUsd(item.lineTotalCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <dl className="space-y-1.5 border-t border-slate-200 px-5 py-4 text-sm">
              <div className="flex justify-between"><dt className="text-slate-600">Subtotal</dt><dd>{formatUsd(order.subtotalCents)}</dd></div>
              <div className="flex justify-between">
                <dt className="text-slate-600">Shipping</dt>
                <dd>{order.shippingCents === null ? <span className="text-slate-400">not set</span> : formatUsd(order.shippingCents)}</dd>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-1.5 font-semibold">
                <dt>Total</dt><dd>{formatUsd(order.subtotalCents + (order.shippingCents ?? 0))}</dd>
              </div>
            </dl>
          </section>

          {(order.paidAt || order.paypalCaptureId) && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 text-sm">
              <h2 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Payment</h2>
              {/* Until someone marks the order paid, a payment PayPal holds or one that does not match needs attention. */}
              {order.paypalCaptureId && order.paypalCaptureStatus !== "COMPLETED" && !order.paidAt ? (
                <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
                  {order.paypalCaptureStatus === "PENDING"
                    ? "The buyer paid by PayPal, but PayPal has not released the money yet. The order stays “Awaiting payment” until it does."
                    : "PayPal took a payment that does not match this order (a different amount, or the order changed while the buyer was paying). Compare it in PayPal, then mark the order paid or refund the buyer."}
                  {paypal && (
                    <form action={checkPaypalPayment} className="mt-3">
                      <input type="hidden" name="orderId" value={order.id} />
                      <button
                        type="submit"
                        className="rounded-full border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                      >
                        Check with PayPal
                      </button>
                    </form>
                  )}
                </div>
              ) : (
                <p className="mt-2 text-slate-700">
                  {order.paypalCaptureStatus === "COMPLETED" ? "Paid by PayPal" : "Marked paid by an admin"}
                  {order.paidAt && <span className="text-slate-500"> · {stamp(order.paidAt)}</span>}
                </p>
              )}
              {order.paypalCaptureId && (
                <p className="mt-2 text-xs text-slate-500">
                  PayPal transaction <span className="font-mono text-slate-700">{order.paypalCaptureId}</span>
                  {order.paypalAmountCents !== null && <> · checkout for {formatUsd(order.paypalAmountCents)}</>}
                </p>
              )}
            </section>
          )}

          <section className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm">
              <h2 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Deliver to</h2>
              <address className="mt-2 not-italic leading-relaxed text-slate-700">
                <div className="font-medium text-slate-900">{order.recipientName}</div>
                <div>{order.clinicName}</div>
                <div>{order.addressLine1}</div>
                {order.addressLine2 && <div>{order.addressLine2}</div>}
                <div>{[order.city, order.region, order.postalCode].filter(Boolean).join(", ")}</div>
                <div>{countryName(order.country, "en")}</div>
                <div>{order.phone}</div>
              </address>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm">
              <h2 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Customer</h2>
              <div className="mt-2 leading-relaxed text-slate-700">
                <div className="font-medium text-slate-900">{customer?.name ?? "—"}</div>
                <div>{customer?.email}</div>
                <div className="text-slate-500">Licence no.: {customer?.licenseNumber ?? "—"}</div>
              </div>
              {order.note && (
                <>
                  <h2 className="mt-4 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Note from buyer</h2>
                  <p className="mt-2 whitespace-pre-wrap text-slate-700">{order.note}</p>
                </>
              )}
            </div>
          </section>
        </div>

        <aside className="h-fit space-y-6">
          {pricesFirst && pricesCard}
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="mb-4 text-sm font-semibold">Update order</h2>
            {needsInstructions && (
              <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
                No payment instructions are set. A confirmed order tells the buyer only that payment details will follow by
                email.{" "}
                <Link href="/admin/settings" className="font-semibold underline underline-offset-2">Add them in Settings</Link>
              </p>
            )}
            <OrderForm
              orderId={order.id}
              status={order.status}
              shipping={centsToInput(order.shippingCents)}
              carrier={order.carrier ?? ""}
              trackingNumber={order.trackingNumber ?? ""}
            />
          </div>

          {!pricesFirst && pricesCard}

          {canBeDelayed(order.status) && (
            <div id="stock" className="scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-sm font-semibold">{delayUntil ? "Waiting for stock" : "Out of stock?"}</h2>
              <p className="mb-4 mt-1 text-[11px] leading-relaxed text-slate-500">
                {delayUntil
                  ? "When the stock arrives — early or late — press “Stock is in” at the bottom. To move the date, change it and send it again."
                  : "Tell the buyer the order has to wait, and until when. They are emailed and see it on their order; the status above stays as it is."}{" "}
                While an order waits, the buyer is not asked to pay, and it cannot be confirmed or shipped.
              </p>
              <DelayForm
                orderId={order.id}
                items={items.map((item) => ({
                  id: item.id,
                  name: item.productName,
                  label: item.label,
                  quantity: item.quantity,
                  outOfStock: item.outOfStock,
                }))}
                delayUntil={order.delayUntil}
                delayNote={order.delayNote}
                tomorrow={dayFromNow(1)}
                language={LANGUAGE[order.locale] ?? "English"}
              />
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
