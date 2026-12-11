import type { Metadata } from "next";
import Link from "next/link";
import { OrderStatusBadge } from "@/components/store/order-status";
import { requireAdmin } from "@/lib/admin";
import { getOpenCarts } from "@/lib/admin-stats";
import { countryName } from "@/lib/countries";
import {
  ADMIN_STATUS_LABEL,
  ORDER_STATUSES,
  formatOrderNumber,
  formatUsd,
  isOrderStatus,
} from "@/lib/order-shared";
import { countOrdersByStatus, getAllOrders } from "@/lib/orders";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Orders" };
export const dynamic = "force-dynamic";

const th = "px-4 py-3 text-start font-semibold";
const empty = "mt-6 rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500";

/**
 * Every order, by stage. "Draft" is the stage before an order exists: what
 * signed-in customers have in their carts and have not ordered.
 */
export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string | string[]; q?: string | string[] }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const requested = typeof params.status === "string" ? params.status : "";
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const view = requested === "draft" ? "draft" : isOrderStatus(requested) ? requested : "all";

  const [counts, carts, rows] = await Promise.all([
    countOrdersByStatus(),
    getOpenCarts(),
    view === "draft" ? [] : getAllOrders({ status: view === "all" ? undefined : view, q }),
  ]);
  const total = ORDER_STATUSES.reduce((n, s) => n + counts[s], 0);

  const tabs = [
    { key: "all", label: "All orders", n: total },
    { key: "draft", label: "Draft · in cart", n: carts.length },
    ...ORDER_STATUSES.map((s) => ({ key: s as string, label: ADMIN_STATUS_LABEL[s], n: counts[s] })),
  ];
  const tabHref = (key: string) => (key === "all" ? "/admin/orders" : `/admin/orders?status=${key}`);

  return (
    <>
      <h1 className="font-serif text-3xl font-normal tracking-tight">Orders</h1>
      <p className="mt-2 text-sm text-slate-600">
        {total} order{total === 1 ? "" : "s"} · {counts.pending} new · {carts.length} still in a cart
      </p>

      <nav aria-label="Order stage" className="mt-6 flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <Link
            key={tab.key}
            href={tabHref(tab.key)}
            aria-current={tab.key === view ? "page" : undefined}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
              tab.key === view
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"
            )}
          >
            {tab.label}
            <span className={cn("ms-1.5", tab.key === view ? "text-slate-300" : "text-slate-400")}>{tab.n}</span>
          </Link>
        ))}
      </nav>

      {view === "draft" ? (
        <>
          <p className="mt-4 max-w-2xl text-xs leading-relaxed text-slate-500">
            Carts of signed-in customers that have not been ordered. A visitor who has not signed in keeps
            their cart in their own browser, so it is not listed here until they sign in.
          </p>
          {carts.length === 0 ? (
            <p className={empty}>No carts waiting.</p>
          ) : (
            <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
              <table className="w-full min-w-[760px] text-start text-xs">
                <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500">
                  <tr>
                    {["Customer", "Country", "In the cart", "Value", "Last change"].map((h) => (
                      <th key={h} className={th}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {carts.map((c) => (
                    <tr key={c.userId} className="align-top">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">
                          {c.clinicName ?? <span className="font-normal text-slate-400">— no clinic details</span>}
                        </div>
                        <div className="text-slate-500">{c.name} · {c.email}</div>
                        {c.phone && <div className="text-slate-500">{c.phone}</div>}
                      </td>
                      <td className="px-4 py-3">{c.country ? countryName(c.country, "en") : "—"}</td>
                      <td className="px-4 py-3">
                        <ul className="space-y-0.5">
                          {c.lines.map((l) => (
                            <li key={l.productName + l.label}>
                              {l.productName} <span className="text-slate-500">{l.label}</span> × {l.quantity}
                              {l.lineTotalCents === null && <span className="ms-1 text-amber-700">(not on sale)</span>}
                            </li>
                          ))}
                        </ul>
                      </td>
                      <td className="px-4 py-3 font-medium">{formatUsd(c.totalCents)}</td>
                      <td className="px-4 py-3 text-slate-500">{c.updatedAt.toISOString().slice(0, 10)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : (
        <>
          <form action="/admin/orders" className="mt-4 flex max-w-md gap-2">
            {view !== "all" && <input type="hidden" name="status" value={view} />}
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Order number, clinic or email"
              aria-label="Search orders"
              className="h-9 min-w-0 flex-1 rounded-full border border-slate-300 bg-white px-4 text-xs outline-none focus:border-slate-900"
            />
            <button type="submit" className="h-9 rounded-full bg-slate-900 px-4 text-xs font-medium text-white hover:bg-slate-800">
              Search
            </button>
            {q && (
              <Link href={tabHref(view)} className="flex h-9 items-center px-2 text-xs text-slate-600 underline-offset-4 hover:underline">
                Clear
              </Link>
            )}
          </form>

          {rows.length === 0 ? (
            <p className={empty}>
              {q ? `No orders match “${q}”.` : view === "all" ? "No orders yet." : `No ${ADMIN_STATUS_LABEL[view].toLowerCase()} orders.`}
            </p>
          ) : (
            <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
              <table className="w-full min-w-[760px] text-start text-xs">
                <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500">
                  <tr>
                    {["Order", "Placed", "Clinic", "Country", "Total", "Tracking", "Status"].map((h) => (
                      <th key={h} className={th}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <Link href={`/admin/orders/${r.id}`} className="font-semibold text-slate-900 underline-offset-4 hover:underline">
                          {formatOrderNumber(r.number)}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-slate-500">{r.createdAt.toISOString().slice(0, 10)}</td>
                      <td className="px-4 py-3">
                        {r.clinicName}
                        <div className="text-slate-500">{r.email}</div>
                      </td>
                      <td className="px-4 py-3">{countryName(r.country, "en")}</td>
                      <td className="px-4 py-3 font-medium">
                        {formatUsd(r.subtotalCents + (r.shippingCents ?? 0))}
                        {r.shippingCents === null && <div className="font-normal text-slate-400">+ shipping</div>}
                      </td>
                      <td className="px-4 py-3 text-slate-500">{r.trackingNumber ?? "—"}</td>
                      <td className="px-4 py-3">
                        <OrderStatusBadge status={r.status} label={ADMIN_STATUS_LABEL[r.status]} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </>
  );
}
