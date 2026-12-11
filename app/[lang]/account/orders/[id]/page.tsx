import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { Navbar } from "@/components/navbar";
import { getNavMenu } from "@/lib/nav-menu";
import { OrderStatusBadge, statusLabel } from "@/components/store/order-status";
import { ACCOUNTS_ENABLED } from "@/lib/accounts";
import { getSessionUser } from "@/lib/auth";
import { fill } from "@/lib/catalog";
import { countryName } from "@/lib/countries";
import { carrierName, formatOrderNumber, formatUsd, trackingUrl } from "@/lib/order-shared";
import { getOrder } from "@/lib/orders";
import { getPaymentInstructions } from "@/lib/settings";
import { getDictionary, hasLocale } from "../../../dictionaries";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string; id: string }>;
  searchParams: Promise<{ placed?: string }>;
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
  const justPlaced = (await searchParams).placed === "1";
  const date = new Intl.DateTimeFormat(lang, { dateStyle: "medium" });
  const track = trackingUrl(order.carrier, order.trackingNumber);
  // Shown from the moment Medistan confirms the order until it is paid.
  const paymentInstructions = order.status === "confirmed" ? await getPaymentInstructions() : null;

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

          <div className="mt-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="font-serif text-3xl font-normal tracking-tight text-slate-900 lg:text-4xl">
                {fill(t.orderNumber, { number: formatOrderNumber(order.number) })}
              </h1>
              <p className="mt-2 text-sm text-slate-600">{fill(t.placedOn, { date: date.format(order.createdAt) })}</p>
            </div>
            <OrderStatusBadge status={order.status} label={statusLabel(order.status, t)} />
          </div>

          {paymentInstructions !== null && (
            <div className="mt-6 rounded-2xl border border-violet-200 bg-violet-50/60 p-5">
              <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-violet-800">{t.paymentTitle}</div>
              <div className="mt-2 flex items-baseline justify-between gap-4 text-sm">
                <span className="text-slate-600">{dict.store.total}</span>
                <span className="text-base font-semibold text-slate-900">
                  {formatUsd(order.subtotalCents + (order.shippingCents ?? 0))}
                </span>
              </div>
              {paymentInstructions ? (
                <>
                  {/* Written by Medistan in English, whatever the page language. */}
                  <p dir="ltr" className="mt-3 whitespace-pre-line text-start text-sm leading-relaxed text-slate-800">
                    {paymentInstructions}
                  </p>
                  <p className="mt-3 text-xs text-slate-600">
                    {fill(t.paymentReference, { number: formatOrderNumber(order.number) })}
                  </p>
                </>
              ) : (
                <p className="mt-3 text-sm leading-relaxed text-slate-700">{t.paymentPending}</p>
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
                    <div className="font-semibold text-slate-900"><bdi>{item.productName}</bdi></div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      <bdi>{item.label}</bdi> · {formatUsd(item.unitPriceCents)} × {item.quantity}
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
