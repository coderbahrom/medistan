import type { OrderStatusValue } from "@/lib/order-shared";

const TONE: Record<OrderStatusValue, string> = {
  pending: "bg-amber-100 text-amber-800",
  confirmed: "bg-violet-100 text-violet-800",
  paid: "bg-sky-100 text-sky-800",
  shipped: "bg-indigo-100 text-indigo-800",
  delivered: "bg-emerald-100 text-emerald-800",
  cancelled: "bg-slate-200 text-slate-600",
};

export function OrderStatusBadge({ status, label }: { status: OrderStatusValue; label: string }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${TONE[status]}`}>
      {label}
    </span>
  );
}

/** Picks the translated label for a status out of the `orders` dictionary section. */
export function statusLabel(
  status: OrderStatusValue,
  t: { statusPending: string; statusConfirmed: string; statusPaid: string; statusShipped: string; statusDelivered: string; statusCancelled: string }
): string {
  return {
    pending: t.statusPending,
    confirmed: t.statusConfirmed,
    paid: t.statusPaid,
    shipped: t.statusShipped,
    delivered: t.statusDelivered,
    cancelled: t.statusCancelled,
  }[status];
}
