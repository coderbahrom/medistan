import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { OrderProgress, type OrderProgressCopy } from "@/components/store/order-progress";
import { OrderStatusBadge, statusLabel } from "@/components/store/order-status";
import { fill, fillCount } from "@/lib/catalog";
import {
  canBeDelayed,
  carrierName,
  dayHasPassed,
  formatDay,
  formatOrderNumber,
  formatUsd,
  trackingUrl,
  type OrderStatusValue,
} from "@/lib/order-shared";

export interface OrderListItem {
  id: string;
  number: number;
  status: OrderStatusValue;
  subtotalCents: number;
  shippingCents: number | null;
  carrier: string | null;
  trackingNumber: string | null;
  shippedAt: Date | null;
  deliveredAt: Date | null;
  /** The day stock is expected ("YYYY-MM-DD") while the order waits for it. */
  delayUntil: string | null;
  createdAt: Date;
  lines: { productSlug: string; productName: string; label: string; quantity: number; image: string | null }[];
}

type Copy = Parameters<typeof statusLabel>[1] &
  OrderProgressCopy & {
    orderNumber: string;
    placedOn: string;
    itemCount: string;
    moreItems: string;
    viewOrder: string;
    payNow: string;
    hintPending: string;
    hintConfirmed: string;
    hintPaid: string;
    hintCancelled: string;
    shippedOn: string;
    deliveredOn: string;
    plusShipping: string;
    trackShipment: string;
    delayBadge: string;
    delayHint: string;
    delayHintOverdue: string;
  };

/** Lines and photos shown before the rest is folded into "+N more". */
const SHOWN_LINES = 3;

/**
 * A buyer's orders, one card each: what was ordered, how far it has got and
 * what happens next. The order's own page has the rest.
 */
export function OrderList({ orders, lang, t }: { orders: OrderListItem[]; lang: string; t: Copy }) {
  const date = new Intl.DateTimeFormat(lang, { dateStyle: "medium" });
  return (
    <ul className="space-y-4">
      {orders.map((o) => {
        const href = `/${lang}/account/orders/${o.id}`;
        const units = o.lines.reduce((n, l) => n + l.quantity, 0);
        // One photo per product, however many sizes of it were ordered.
        const photos = [...new Map(o.lines.filter((l) => l.image).map((l) => [l.productSlug, l.image as string])).values()];
        const track = trackingUrl(o.carrier, o.trackingNumber);

        const delayUntil = canBeDelayed(o.status) ? o.delayUntil : null;

        // What happens next, in one line. Waiting for stock comes before the rest.
        const hint = delayUntil
          ? dayHasPassed(delayUntil)
            ? t.delayHintOverdue
            : fill(t.delayHint, { date: formatDay(delayUntil, lang) })
          : o.status === "pending"
            ? t.hintPending
            : o.status === "confirmed"
              ? t.hintConfirmed
              : o.status === "paid"
                ? t.hintPaid
                : o.status === "shipped"
                  ? o.shippedAt && fill(t.shippedOn, { date: date.format(o.shippedAt) })
                  : o.status === "delivered"
                    ? o.deliveredAt && fill(t.deliveredOn, { date: date.format(o.deliveredAt) })
                    : t.hintCancelled;

        return (
          <li key={o.id} className="rounded-2xl border border-slate-200 bg-white">
            <div className="flex flex-wrap items-start justify-between gap-3 p-5 pb-0">
              <div>
                <Link href={href} className="text-sm font-semibold text-slate-900 underline-offset-4 hover:underline">
                  {fill(t.orderNumber, { number: formatOrderNumber(o.number) })}
                </Link>
                <div className="mt-0.5 text-xs text-slate-500">{fill(t.placedOn, { date: date.format(o.createdAt) })}</div>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                {delayUntil && (
                  <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-900">{t.delayBadge}</span>
                )}
                <OrderStatusBadge status={o.status} label={statusLabel(o.status, t)} />
              </div>
            </div>

            {o.status !== "cancelled" && (
              <div className="px-1 pt-5 sm:px-5">
                <OrderProgress status={o.status} t={t} />
              </div>
            )}

            <div className="flex flex-wrap items-end justify-between gap-4 p-5">
              <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
                {photos.length > 0 && (
                  <div className="flex shrink-0 -space-x-3 rtl:space-x-reverse">
                    {photos.slice(0, SHOWN_LINES).map((src) => (
                      <span key={src} className="relative h-14 w-14 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                        <Image src={src} alt="" fill sizes="56px" className="object-contain p-1" />
                      </span>
                    ))}
                  </div>
                )}
                <ul className="min-w-0 space-y-0.5 text-sm text-slate-700">
                  {o.lines.slice(0, SHOWN_LINES).map((l) => (
                    <li key={l.productSlug + l.label}>
                      <bdi className="font-medium text-slate-900">{l.productName}</bdi>{" "}
                      <span className="whitespace-nowrap">
                        <bdi className="text-slate-500">{l.label}</bdi> × {l.quantity}
                      </span>
                    </li>
                  ))}
                  {o.lines.length > SHOWN_LINES && (
                    <li className="text-xs text-slate-500">{fill(t.moreItems, { count: o.lines.length - SHOWN_LINES })}</li>
                  )}
                </ul>
              </div>
              <div className="ms-auto text-end">
                <div className="text-xs text-slate-500">{fillCount(lang, t.itemCount, units)}</div>
                <div className="text-base font-semibold text-slate-900">
                  {formatUsd(o.subtotalCents + (o.shippingCents ?? 0))}
                </div>
                {o.shippingCents === null && o.status !== "cancelled" && (
                  <div className="text-xs text-slate-500">{t.plusShipping}</div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-b-2xl border-t border-slate-100 bg-slate-50/60 px-5 py-3 text-xs">
              <div className={delayUntil ? "min-w-0 font-medium text-amber-800" : "min-w-0 text-slate-600"}>
                {hint}
                {o.status === "shipped" && o.trackingNumber && (
                  <span className="block whitespace-nowrap sm:ms-2 sm:inline">
                    {carrierName(o.carrier)} <bdi dir="ltr" className="font-mono text-slate-800">{o.trackingNumber}</bdi>
                  </span>
                )}
              </div>
              <div className="ms-auto flex items-center gap-4">
                {o.status === "shipped" && track && (
                  <a href={track} target="_blank" rel="noopener noreferrer" className="font-semibold text-slate-900 underline underline-offset-4">
                    {t.trackShipment}
                  </a>
                )}
                {o.status === "confirmed" && !delayUntil ? (
                  <Link href={href} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-slate-900 px-4 font-semibold text-white hover:bg-slate-800">
                    {t.payNow}
                    <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                  </Link>
                ) : (
                  <Link href={href} className="inline-flex items-center gap-1 font-semibold text-slate-900 underline-offset-4 hover:underline">
                    {t.viewOrder}
                    <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                  </Link>
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
