import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { TestBadge } from "@/components/admin/test-badge";
import { OrderStatusBadge } from "@/components/store/order-status";
import { requireAdmin } from "@/lib/admin";
import { getOpenCarts } from "@/lib/admin-stats";
import { countryName } from "@/lib/countries";
import {
  ADMIN_STATUS_LABEL,
  ORDER_STATUSES,
  canBeDelayed,
  carrierName,
  dayHasPassed,
  formatDay,
  formatOrderNumber,
  formatUsd,
  isOrderStatus,
  trackingUrl,
  type OrderStatusValue,
} from "@/lib/order-shared";
import { ADMIN_ORDERS_PAGE_SIZE, countOrdersByStatus, getAllOrders } from "@/lib/orders";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Orders" };
export const dynamic = "force-dynamic";

const th = "px-3 py-3 text-start font-semibold";
const day = (date: Date) => date.toISOString().slice(0, 10);

/** What the order is waiting on from Medistan, if anything. */
const NEXT_STEP: Partial<Record<OrderStatusValue, string>> = {
  pending: "Confirm and set shipping",
  paid: "Pack and ship",
  shipped: "Mark delivered on arrival",
};

/** "today", "1 day", "5 days" — how long an order has been waiting. */
function waiting(since: Date): string {
  const days = Math.floor((Date.now() - since.getTime()) / 86_400_000);
  return days <= 0 ? "today" : days === 1 ? "1 day" : `${days} days`;
}
const empty = "mt-6 rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500";

/**
 * Every order, by stage. "Draft" is the stage before an order exists: what
 * signed-in customers have in their carts and have not ordered.
 */
export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string | string[]; q?: string | string[]; page?: string | string[] }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const requested = typeof params.status === "string" ? params.status : "";
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const view = requested === "draft" ? "draft" : isOrderStatus(requested) ? requested : "all";
  // Capped so that a made-up page number cannot reach the database as an absurd offset.
  const page = Math.min(10_000, Math.max(1, Number.parseInt(typeof params.page === "string" ? params.page : "1", 10) || 1));

  const [counts, carts, found] = await Promise.all([
    countOrdersByStatus(),
    getOpenCarts(),
    view === "draft" ? null : getAllOrders({ status: view === "all" ? undefined : view, q, page }),
  ]);
  const rows = found?.rows ?? [];
  const matching = found?.total ?? 0;
  const pages = Math.max(1, Math.ceil(matching / ADMIN_ORDERS_PAGE_SIZE));
  /** Another page of the same list: same stage, same search. */
  const pageHref = (n: number) => {
    const query = new URLSearchParams();
    if (view !== "all") query.set("status", view);
    if (q) query.set("q", q);
    if (n > 1) query.set("page", String(n));
    const text = query.toString();
    return text ? `/admin/orders?${text}` : "/admin/orders";
  };
  // A page past the end — an old link, or orders that have since moved on — lands on the last one.
  if (page > pages) redirect(pageHref(pages));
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
                      <td className="px-3 py-3">
                        <div className="font-medium text-slate-900">
                          {c.clinicName ?? <span className="font-normal text-slate-400">— no clinic details</span>}
                          {c.test && <TestBadge className="ms-2" />}
                        </div>
                        <div className="text-slate-500">{c.name} · {c.email}</div>
                        {c.phone && <div className="text-slate-500">{c.phone}</div>}
                      </td>
                      <td className="px-3 py-3">{c.country ? countryName(c.country, "en") : "—"}</td>
                      <td className="px-3 py-3">
                        <ul className="space-y-0.5">
                          {c.lines.map((l) => (
                            <li key={l.productName + l.label}>
                              {l.productName} <span className="whitespace-nowrap text-slate-500">{l.label} × {l.quantity}</span>
                              {l.lineTotalCents === null && <span className="ms-1 text-amber-700">(not on sale)</span>}
                            </li>
                          ))}
                        </ul>
                      </td>
                      <td className="px-3 py-3 font-medium">{formatUsd(c.totalCents)}</td>
                      <td className="px-3 py-3 text-slate-500">{c.updatedAt.toISOString().slice(0, 10)}</td>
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
              {q ? `No orders match “${q}”.` : view === "all" ? "No orders yet." : `Nothing under “${ADMIN_STATUS_LABEL[view]}”.`}
            </p>
          ) : (
            <>
              <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
                <table className="w-full min-w-[900px] text-start text-xs">
                  <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500">
                    <tr>
                      {["Order", "Customer", "Items", "Total", "Payment", "Shipment", "Status"].map((h) => (
                        <th key={h} className={th}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((r) => {
                      const units = r.lines.reduce((n, l) => n + l.quantity, 0);
                      const track = trackingUrl(r.carrier, r.trackingNumber);
                      // Money PayPal has taken but not released, or that does not match the order.
                      const paymentHeld = r.paypalCaptureId !== null && r.paypalCaptureStatus !== "COMPLETED" && !r.paidAt;
                      const next = NEXT_STEP[r.status];
                      const waitingUntil = canBeDelayed(r.status) ? r.delayUntil : null;
                      return (
                        <tr key={r.id} className="align-top hover:bg-slate-50">
                          <td className="px-3 py-3">
                            <Link href={`/admin/orders/${r.id}`} className="font-semibold text-slate-900 underline-offset-4 hover:underline">
                              {formatOrderNumber(r.number)}
                            </Link>
                            <div className="mt-0.5 text-slate-500">{day(r.createdAt)}</div>
                            {r.status === "pending" && (
                              <div className="mt-0.5 font-medium whitespace-nowrap text-amber-700">waiting {waiting(r.createdAt)}</div>
                            )}
                            {r.status === "paid" && r.paidAt && (
                              <div className="mt-0.5 font-medium whitespace-nowrap text-amber-700">paid {waiting(r.paidAt)} ago</div>
                            )}
                          </td>
                          <td className="px-3 py-3">
                            <div className="font-medium text-slate-900">
                              {r.clinicName}
                              {r.dealer && (
                                <span className="ms-2 rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold text-sky-900">Dealer</span>
                              )}
                              {r.test && <TestBadge className="ms-2" />}
                            </div>
                            <div className="text-slate-600">{r.recipientName} · {countryName(r.country, "en")}</div>
                            <div className="break-all text-slate-500">{r.email}</div>
                            <div className="text-slate-500">{r.phone}</div>
                          </td>
                          <td className="px-3 py-3">
                            <div className="font-medium text-slate-900">{units} item{units === 1 ? "" : "s"}</div>
                            <ul className="mt-0.5 space-y-0.5 text-slate-600">
                              {r.lines.slice(0, 3).map((l) => (
                                <li key={l.productSlug + l.label}>
                                  {l.productName} <span className="whitespace-nowrap text-slate-500">{l.label} × {l.quantity}</span>
                                </li>
                              ))}
                              {r.lines.length > 3 && <li className="text-slate-400">+{r.lines.length - 3} more</li>}
                            </ul>
                          </td>
                          <td className="px-3 py-3 font-medium whitespace-nowrap">
                            {formatUsd(r.subtotalCents + (r.shippingCents ?? 0))}
                            {r.shippingCents === null ? (
                              r.status !== "cancelled" && <div className="font-normal text-slate-400">+ shipping</div>
                            ) : (
                              <div className="font-normal text-slate-500">incl. {formatUsd(r.shippingCents)} shipping</div>
                            )}
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            {paymentHeld ? (
                              <span className="font-medium text-amber-700">PayPal — needs a look</span>
                            ) : r.paidAt ? (
                              <>
                                <div className="font-medium text-slate-900">
                                  {r.paypalCaptureStatus === "COMPLETED" ? "PayPal" : "Marked paid"}
                                </div>
                                <div className="text-slate-500">{day(r.paidAt)}</div>
                              </>
                            ) : (
                              <span className="text-slate-400">{r.status === "cancelled" ? "—" : "Not paid"}</span>
                            )}
                          </td>
                          <td className="px-3 py-3">
                            {r.trackingNumber ? (
                              <>
                                <div className="font-medium text-slate-900">{carrierName(r.carrier) ?? "—"}</div>
                                {track ? (
                                  <a href={track} target="_blank" rel="noopener noreferrer" className="font-mono text-slate-700 underline underline-offset-2">
                                    {r.trackingNumber}
                                  </a>
                                ) : (
                                  <div className="font-mono text-slate-700">{r.trackingNumber}</div>
                                )}
                                {r.shippedAt && <div className="text-slate-500">{day(r.shippedAt)}</div>}
                              </>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="px-3 py-3">
                            <OrderStatusBadge status={r.status} label={ADMIN_STATUS_LABEL[r.status]} />
                            {waitingUntil ? (
                              <div className={`mt-1.5 text-[11px] font-medium ${dayHasPassed(waitingUntil) ? "text-red-700" : "text-amber-800"}`}>
                                {dayHasPassed(waitingUntil) ? "Stock date passed — " : "Waiting for stock — "}
                                {formatDay(waitingUntil, "en-GB")}
                              </div>
                            ) : (
                              next && <div className="mt-1.5 text-[11px] text-slate-500">{next}</div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {pages > 1 && (
                <nav aria-label="Pages" className="mt-4 flex items-center justify-between text-xs text-slate-600">
                  <span>
                    {(page - 1) * ADMIN_ORDERS_PAGE_SIZE + 1}–{(page - 1) * ADMIN_ORDERS_PAGE_SIZE + rows.length} of {matching}
                  </span>
                  <span className="flex gap-2">
                    {page > 1 && (
                      <Link href={pageHref(page - 1)} className="rounded-full border border-slate-300 bg-white px-3.5 py-1.5 font-medium hover:border-slate-500">
                        ← Newer
                      </Link>
                    )}
                    {page < pages && (
                      <Link href={pageHref(page + 1)} className="rounded-full border border-slate-300 bg-white px-3.5 py-1.5 font-medium hover:border-slate-500">
                        Older →
                      </Link>
                    )}
                  </span>
                </nav>
              )}
            </>
          )}
        </>
      )}
    </>
  );
}
