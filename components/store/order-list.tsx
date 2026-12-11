import Link from "next/link";
import { OrderStatusBadge, statusLabel } from "@/components/store/order-status";
import { fill } from "@/lib/catalog";
import { formatOrderNumber, formatUsd, type OrderStatusValue } from "@/lib/order-shared";

export interface OrderListItem {
  id: string;
  number: number;
  status: OrderStatusValue;
  subtotalCents: number;
  shippingCents: number | null;
  createdAt: Date;
}

/** A buyer's orders, one row each, linking to the order's page. */
export function OrderList({
  orders,
  lang,
  t,
}: {
  orders: OrderListItem[];
  lang: string;
  t: Parameters<typeof statusLabel>[1] & { orderNumber: string; placedOn: string };
}) {
  const date = new Intl.DateTimeFormat(lang, { dateStyle: "medium" });
  return (
    <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
      {orders.map((o) => (
        <li key={o.id}>
          <Link
            href={`/${lang}/account/orders/${o.id}`}
            className="flex flex-wrap items-center justify-between gap-3 p-5 first:rounded-t-2xl last:rounded-b-2xl hover:bg-slate-50"
          >
            <div>
              <div className="text-sm font-semibold text-slate-900">
                {fill(t.orderNumber, { number: formatOrderNumber(o.number) })}
              </div>
              <div className="mt-0.5 text-xs text-slate-500">{fill(t.placedOn, { date: date.format(o.createdAt) })}</div>
            </div>
            <div className="flex items-center gap-4">
              <OrderStatusBadge status={o.status} label={statusLabel(o.status, t)} />
              <span className="text-sm font-semibold">{formatUsd(o.subtotalCents + (o.shippingCents ?? 0))}</span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
