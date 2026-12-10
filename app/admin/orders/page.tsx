import type { Metadata } from "next";
import Link from "next/link";
import { OrderStatusBadge } from "@/components/store/order-status";
import { requireAdmin } from "@/lib/admin";
import { countryName } from "@/lib/countries";
import { formatOrderNumber, formatUsd } from "@/lib/order-shared";
import { getAllOrders } from "@/lib/orders";

export const metadata: Metadata = { title: "Orders" };
export const dynamic = "force-dynamic";

export default async function AdminOrdersPage() {
  await requireAdmin();
  const rows = await getAllOrders();
  const pending = rows.filter((r) => r.status === "pending").length;

  return (
    <>
      <h1 className="font-serif text-3xl font-normal tracking-tight">Orders</h1>
      <p className="mt-2 text-sm text-slate-600">
        {rows.length} order{rows.length === 1 ? "" : "s"} · {pending} waiting for you
      </p>

      {rows.length === 0 ? (
        <p className="mt-8 rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No orders yet.
        </p>
      ) : (
        <div className="mt-8 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full min-w-[720px] text-start text-xs">
            <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500">
              <tr>
                {["Order", "Placed", "Clinic", "Country", "Total", "Status"].map((h) => (
                  <th key={h} className="px-4 py-3 text-start font-semibold">{h}</th>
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
                  <td className="px-4 py-3">
                    <OrderStatusBadge status={r.status} label={r.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
