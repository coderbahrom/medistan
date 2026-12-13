import type { Metadata } from "next";
import Link from "next/link";
import { OrderStatusBadge } from "@/components/store/order-status";
import { requireAdmin } from "@/lib/admin";
import { countAccountsWithoutDetails, getOverview } from "@/lib/admin-stats";
import { ADMIN_STATUS_LABEL, formatOrderNumber, formatUsd } from "@/lib/order-shared";
import { getAllOrders } from "@/lib/orders";

export const metadata: Metadata = { title: "Overview" };
export const dynamic = "force-dynamic";

function Stat({ label, value, hint, href }: { label: string; value: string; hint?: string; href?: string }) {
  const body = (
    <>
      <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">{label}</div>
      <div className="mt-2 font-serif text-3xl tracking-tight text-slate-900">{value}</div>
      {hint && <div className="mt-1 text-xs text-slate-500">{hint}</div>}
    </>
  );
  const box = "block rounded-2xl border border-slate-200 bg-white p-5";
  return href ? (
    <Link href={href} className={`${box} transition-colors hover:border-slate-400`}>{body}</Link>
  ) : (
    <div className={box}>{body}</div>
  );
}

export default async function AdminOverviewPage() {
  await requireAdmin();
  const [overview, recent, withoutDetails] = await Promise.all([
    getOverview(),
    getAllOrders(),
    countAccountsWithoutDetails(),
  ]);
  const latest = recent.rows.slice(0, 6);

  // What needs someone's hand today, most urgent first.
  const todo = [
    overview.newOrders > 0 && {
      text: `${overview.newOrders} new order${overview.newOrders === 1 ? "" : "s"} to confirm`,
      href: "/admin/orders?status=pending",
    },
    overview.awaitingPayment > 0 && {
      text: `${overview.awaitingPayment} confirmed order${overview.awaitingPayment === 1 ? "" : "s"} awaiting payment`,
      href: "/admin/orders?status=confirmed",
    },
    overview.toShip > 0 && {
      text: `${overview.toShip} paid order${overview.toShip === 1 ? "" : "s"} to ship`,
      href: "/admin/orders?status=paid",
    },
    overview.unpricedSizes > 0 && {
      text: `${overview.unpricedSizes} size${overview.unpricedSizes === 1 ? "" : "s"} without a price — customers cannot buy ${overview.unpricedSizes === 1 ? "it" : "them"}`,
      href: "/admin/prices",
    },
    overview.openCarts > 0 && {
      text: `${overview.openCarts} cart${overview.openCarts === 1 ? "" : "s"} not ordered yet`,
      href: "/admin/orders?status=draft",
    },
    withoutDetails > 0 && {
      text: `${withoutDetails} account${withoutDetails === 1 ? "" : "s"} without clinic details`,
      href: "/admin/customers",
    },
  ].filter((item): item is { text: string; href: string } => Boolean(item));

  return (
    <>
      <h1 className="font-serif text-3xl font-normal tracking-tight">Overview</h1>
      <p className="mt-2 text-sm text-slate-600">
        Where the shop stands right now. Sales, customers and top products leave out your test accounts.
      </p>

      <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat
          label="New orders"
          value={String(overview.newOrders)}
          hint="waiting for you"
          href="/admin/orders?status=pending"
        />
        <Stat
          label="Sales, last 30 days"
          value={formatUsd(overview.salesLast30DaysCents)}
          hint={`${formatUsd(overview.salesCents)} in ${overview.ordersSold} paid order${overview.ordersSold === 1 ? "" : "s"} overall`}
        />
        <Stat
          label="Customers"
          value={String(overview.customers)}
          hint={`${overview.customersLast30Days} new in 30 days`}
          href="/admin/customers"
        />
        <Stat
          label="In carts"
          value={String(overview.openCarts)}
          hint="not ordered yet"
          href="/admin/orders?status=draft"
        />
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-5">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-2">
          <h2 className="text-sm font-semibold text-slate-900">Needs attention</h2>
          {todo.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">Nothing is waiting.</p>
          ) : (
            <ul className="mt-4 space-y-2 text-sm">
              {todo.map((item) => (
                <li key={item.href + item.text}>
                  <Link href={item.href} className="text-slate-900 underline-offset-4 hover:underline">
                    {item.text}
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <h2 className="mt-8 text-sm font-semibold text-slate-900">Best sellers</h2>
          {overview.topProducts.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No paid orders yet.</p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100 text-sm">
              {overview.topProducts.map((p) => (
                <li key={p.productName + p.label} className="flex items-baseline justify-between gap-4 py-2">
                  <span>
                    {p.productName} <span className="text-slate-500">{p.label}</span>
                  </span>
                  <span className="shrink-0 text-slate-600">
                    {p.units} × · {formatUsd(p.revenueCents)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Latest orders</h2>
            <Link href="/admin/orders" className="text-xs font-medium text-slate-600 underline-offset-4 hover:text-slate-900 hover:underline">
              All orders
            </Link>
          </div>
          {latest.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No orders yet.</p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100 text-sm">
              {latest.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5">
                  <Link href={`/admin/orders/${o.id}`} className="font-semibold text-slate-900 underline-offset-4 hover:underline">
                    {formatOrderNumber(o.number)}
                  </Link>
                  <span className="min-w-0 flex-1 truncate text-slate-600">{o.clinicName}</span>
                  <span className="text-xs text-slate-500">{o.createdAt.toISOString().slice(0, 10)}</span>
                  <span className="font-medium">{formatUsd(o.subtotalCents + (o.shippingCents ?? 0))}</span>
                  <OrderStatusBadge status={o.status} label={ADMIN_STATUS_LABEL[o.status]} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
