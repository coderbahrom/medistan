import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AlertCircle, CheckCircle2, Clock, Handshake, Lock, PackageX } from "lucide-react";
import { Navbar } from "@/components/navbar";
import { getNavMenu } from "@/lib/nav-menu";
import { OrderProgress } from "@/components/store/order-progress";
import { OrderStatusBadge, statusLabel } from "@/components/store/order-status";
import { PayButton } from "@/components/store/pay-button";
import { ACCOUNTS_ENABLED } from "@/lib/accounts";
import { getSessionUser } from "@/lib/auth";
import { CONTACT } from "@/lib/contact";
import { waMsg } from "@/lib/whatsapp";
import { fill } from "@/lib/catalog";
import { countryName } from "@/lib/countries";
import {
  canBeDelayed,
  carrierName,
  dayHasPassed,
  formatDay,
  formatOrderNumber,
  formatUsd,
  trackingUrl,
} from "@/lib/order-shared";
import { getOrder } from "@/lib/orders";
import { paypalEnabled } from "@/lib/paypal";
import { isPaymentOutcome } from "@/lib/paypal-payments";
import { getPaymentInstructions } from "@/lib/settings";
import { getDictionary, hasLocale } from "../../../dictionaries";
import { payWithPaypal } from "../actions";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string; id: string }>;
  searchParams: Promise<{ placed?: string; payment?: string }>;
}) {
  const { lang, id } = await params;
  if (!ACCOUNTS_ENABLED || !hasLocale(lang)) notFound();
  const user = await getSessionUser();
  if (!user) redirect(`/${lang}/login`);

  // Scoped to the signed-in buyer: someone else's order id is a 404.
  const found = await getOrder(id, user.id);
  if (!found) notFound();
  const { order, items } = found;

  const dict = await getDictionary(lang);
  const t = dict.orders;
  const query = await searchParams;
  const justPlaced = query.placed === "1";
  const date = new Intl.DateTimeFormat(lang, { dateStyle: "medium" });
  const track = trackingUrl(order.carrier, order.trackingNumber);
  // Waiting for stock: said at the top, and on the lines it is about.
  const delayUntil = canBeDelayed(order.status) ? order.delayUntil : null;
  const delayOverdue = delayUntil !== null && dayHasPassed(delayUntil);
  // An order that is waiting for stock does not ask for money yet.
  const paymentOnHold = order.status === "confirmed" && delayUntil !== null;
  // Shown from the moment Medistan confirms the order until it is paid.
  const paymentInstructions =
    order.status === "confirmed" && !paymentOnHold ? await getPaymentInstructions() : null;
  const total = order.subtotalCents + (order.shippingCents ?? 0);
  // PayPal has the money but has not released it, or a person has to look at
  // it: the buyer is told, and not offered a second payment.
  const paymentHeld = order.status === "confirmed" && order.paypalCaptureId !== null;
  const canPayOnline =
    order.status === "confirmed" && order.shippingCents !== null && !paymentHeld && !paymentOnHold && paypalEnabled();

  // What the buyer is told on coming back from PayPal. The order itself decides
  // where it can: a link saying "paid" shows nothing unless the order is paid.
  const outcome = isPaymentOutcome(query.payment) ? query.payment : null;
  const paidNow = outcome === "paid" && order.status === "paid";
  const paymentProblem =
    order.status !== "confirmed" || paymentHeld
      ? null
      : outcome === "failed"
        ? t.paymentFailed
        : outcome === "changed"
          ? t.paymentChanged
          : outcome === "unclear"
            ? t.paymentUnclear
            : null;

  return (
    <main className="min-h-screen bg-white text-slate-900 antialiased">
      <Navbar lang={lang} t={dict.nav} menu={await getNavMenu(lang)} />
      <section className="bg-linear-to-b from-slate-50/60 to-white px-6 py-14 lg:py-20">
        <div className="mx-auto w-full max-w-3xl">
          <Link href={`/${lang}/account/orders`} className="text-xs font-medium text-slate-500 hover:text-slate-900">
            ← {t.backToOrders}
          </Link>

          {justPlaced && (
            <div className="mt-6 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <h2 className="text-base font-semibold">{t.placedTitle}</h2>
                <p className="mt-1 text-sm leading-relaxed opacity-90">{t.placedBody}</p>
              </div>
            </div>
          )}

          {paidNow && (
            <div role="status" className="mt-6 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
              <p className="text-sm font-medium leading-relaxed">{t.paymentReceived}</p>
            </div>
          )}
          {paymentHeld && (
            <div role="status" className="mt-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-900">
              <Clock className="mt-0.5 h-5 w-5 shrink-0" />
              <p className="text-sm leading-relaxed">{t.paymentProcessing}</p>
            </div>
          )}
          {paymentProblem && (
            <div role="alert" className="mt-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-5 text-red-900">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
              <p className="text-sm leading-relaxed">{paymentProblem}</p>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="font-serif text-3xl font-normal tracking-tight text-slate-900 lg:text-4xl">
                {fill(t.orderNumber, { number: formatOrderNumber(order.number) })}
              </h1>
              <p className="mt-2 text-sm text-slate-600">{fill(t.placedOn, { date: date.format(order.createdAt) })}</p>
            </div>
            <OrderStatusBadge status={order.status} label={statusLabel(order.status, t)} />
          </div>

          {order.status !== "cancelled" && (
            <div className="mt-6 rounded-2xl border border-slate-200 bg-white px-1 py-5 sm:px-5">
              <OrderProgress status={order.status} t={t} />
            </div>
          )}

          {order.dealer && order.status === "pending" && (
            <div className="mt-6 rounded-2xl border border-sky-200 bg-sky-50 p-5 text-sky-950">
              <div className="flex items-start gap-3">
                <Handshake className="mt-0.5 h-5 w-5 shrink-0 text-sky-700" aria-hidden />
                <div className="min-w-0">
                  <h2 className="text-base font-semibold">{t.dealerTitle}</h2>
                  <p className="mt-1 text-sm leading-relaxed">{t.dealerBody}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm">
                    <a
                      href={waMsg.dealerOrder(formatOrderNumber(order.number))}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-10 items-center rounded-full bg-slate-900 px-5 font-semibold text-white hover:bg-slate-800"
                    >
                      WhatsApp
                    </a>
                    <a
                      href={`mailto:${CONTACT.email}?subject=${encodeURIComponent(`Order ${formatOrderNumber(order.number)} — dealer price`)}`}
                      dir="ltr"
                      className="font-semibold underline underline-offset-4"
                    >
                      {CONTACT.email}
                    </a>
                  </div>
                </div>
              </div>
            </div>
          )}

          {delayUntil && (
            <div role="status" className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-950">
              <div className="flex items-start gap-3">
                <PackageX className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden />
                <div className="min-w-0">
                  <h2 className="text-base font-semibold">
                    {delayOverdue ? t.delayTitleOverdue : fill(t.delayTitle, { date: formatDay(delayUntil, lang) })}
                  </h2>
                  <p className="mt-1 text-sm leading-relaxed">
                    {delayOverdue ? fill(t.delayBodyOverdue, { date: formatDay(delayUntil, lang) }) : t.delayBody}
                  </p>
                  {order.delayNote && (
                    <div className="mt-3 rounded-xl border border-amber-200 bg-white/70 p-3">
                      <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-800">{t.delayNoteTitle}</div>
                      {/* Written by Medistan in English, whatever the page language. */}
                      <p dir="ltr" className="mt-1 whitespace-pre-line text-start text-sm leading-relaxed text-slate-800">{order.delayNote}</p>
                    </div>
                  )}
                  {paymentOnHold && !paymentHeld && (
                    <p className="mt-3 text-sm font-semibold leading-relaxed">{t.delayPayLater}</p>
                  )}
                  <p className="mt-3 text-sm leading-relaxed">
                    {t.delayCancel}{" "}
                    <Link href={`/${lang}/contact`} className="font-semibold underline underline-offset-4">{t.delayContact}</Link>
                  </p>
                </div>
              </div>
            </div>
          )}

          {paymentInstructions !== null && !paymentHeld && !paymentOnHold && (
            <div className="mt-6 rounded-2xl border border-violet-200 bg-violet-50/60 p-5">
              <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-violet-800">{t.paymentTitle}</div>
              <div className="mt-2 flex items-baseline justify-between gap-4 text-sm">
                <span className="text-slate-600">{dict.store.total}</span>
                <span className="text-base font-semibold text-slate-900">{formatUsd(total)}</span>
              </div>
              {canPayOnline && (
                <form action={payWithPaypal} className="mt-4">
                  <input type="hidden" name="orderId" value={order.id} />
                  <input type="hidden" name="lang" value={lang} />
                  <PayButton
                    label={fill(t.payWithPaypal, { total: formatUsd(total) })}
                    // Isolated, so that in Arabic the "$" stays in front of the figure.
                    short={fill(t.payAmount, { total: `\u2066${formatUsd(total)}\u2069` })}
                    busyLabel={t.paying}
                  />
                  <p className="mt-3 flex items-start gap-1.5 text-xs text-slate-600">
                    <Lock className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
                    {t.paypalRedirect}
                  </p>
                </form>
              )}
              {paymentInstructions ? (
                <>
                  {canPayOnline && (
                    <div className="mt-5 border-t border-violet-200 pt-4 text-[10px] font-semibold uppercase tracking-[0.18em] text-violet-800">
                      {t.payOtherWays}
                    </div>
                  )}
                  {/* Written by Medistan in English, whatever the page language. */}
                  <p dir="ltr" className="mt-3 whitespace-pre-line text-start text-sm leading-relaxed text-slate-800">
                    {paymentInstructions}
                  </p>
                  <p className="mt-3 text-xs text-slate-600">
                    {fill(t.paymentReference, { number: formatOrderNumber(order.number) })}
                  </p>
                </>
              ) : (
                !canPayOnline && <p className="mt-3 text-sm leading-relaxed text-slate-700">{t.paymentPending}</p>
              )}
            </div>
          )}

          {order.trackingNumber && (
            <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
              <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">{t.tracking}</div>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                <span className="font-medium">{carrierName(order.carrier)}</span>
                <span dir="ltr" className="font-mono text-slate-700">{order.trackingNumber}</span>
                {track && (
                  <a href={track} target="_blank" rel="noopener noreferrer" className="font-medium text-slate-900 underline underline-offset-4">
                    {t.trackShipment}
                  </a>
                )}
              </div>
            </div>
          )}

          <div className="mt-6 rounded-2xl border border-slate-200 bg-white">
            <ul className="divide-y divide-slate-100">
              {items.map((item) => (
                <li key={item.id} className="flex items-start justify-between gap-4 p-5 text-sm">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold text-slate-900">
                      <bdi>{item.productName}</bdi>
                      {delayUntil && item.outOfStock && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">{t.outOfStock}</span>
                      )}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      <bdi>{item.label}</bdi> ·{" "}
                      {item.listUnitPriceCents !== null && (
                        <span className="text-slate-400 line-through">{formatUsd(item.listUnitPriceCents)}</span>
                      )}{" "}
                      {formatUsd(item.unitPriceCents)} × {item.quantity}
                      {item.listUnitPriceCents !== null && (
                        <span className="ms-2 inline-block whitespace-nowrap rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">{t.agreedPrice}</span>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 font-semibold">{formatUsd(item.lineTotalCents)}</div>
                </li>
              ))}
            </ul>
            <dl className="space-y-2 border-t border-slate-200 p-5 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-600">{dict.store.subtotal}</dt>
                <dd className="font-medium">{formatUsd(order.subtotalCents)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-600">{t.shipping}</dt>
                <dd className={order.shippingCents === null ? "text-slate-500" : "font-medium"}>
                  {order.shippingCents === null ? t.shippingTbc : formatUsd(order.shippingCents)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-2 text-base">
                <dt className="font-semibold">{dict.store.total}</dt>
                <dd className="font-semibold">{formatUsd(order.subtotalCents + (order.shippingCents ?? 0))}</dd>
              </div>
            </dl>
          </div>

          <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 text-sm">
            <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">{t.deliverTo}</div>
            <address className="mt-2 not-italic leading-relaxed text-slate-700">
              <div className="font-medium text-slate-900">{order.recipientName}</div>
              <div>{order.clinicName}</div>
              <div>{order.addressLine1}</div>
              {order.addressLine2 && <div>{order.addressLine2}</div>}
              <div>{[order.city, order.region, order.postalCode].filter(Boolean).join(", ")}</div>
              <div>{countryName(order.country, lang)}</div>
              <div dir="ltr" className="text-start">{order.phone}</div>
            </address>
          </div>
        </div>
      </section>
    </main>
  );
}
