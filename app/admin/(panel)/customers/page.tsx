import type { Metadata } from "next";
import { RoleControl } from "@/components/admin/role-control";
import { TestAccountControl } from "@/components/admin/test-account-control";
import { TestBadge } from "@/components/admin/test-badge";
import { requireAdmin } from "@/lib/admin";
import { getCustomers } from "@/lib/admin-stats";
import { countryName } from "@/lib/countries";
import { formatUsd } from "@/lib/order-shared";

export const metadata: Metadata = { title: "Customers" };
export const dynamic = "force-dynamic";

export default async function AdminCustomersPage() {
  const admin = await requireAdmin();

  // Every account, newest first; clinic details are missing until the buyer saves them.
  const rows = await getCustomers();
  const admins = rows.filter((r) => r.role === "admin").length;

  return (
    <>
      <h1 className="font-serif text-3xl font-normal tracking-tight">Customers</h1>
      <p className="mt-2 text-sm text-slate-600">
        {rows.length} registered account{rows.length === 1 ? "" : "s"} · {admins} admin{admins === 1 ? "" : "s"}
      </p>
      <p className="mt-2 max-w-2xl text-xs leading-relaxed text-slate-500">
        To make someone an admin they first need an account: ask them to register on the site, then use
        “Make admin” in their row.
      </p>
      <p className="mt-2 max-w-2xl text-xs leading-relaxed text-slate-500">
        A <span className="font-semibold text-slate-700">test account</span> is one you order from yourselves to try
        the shop. Its orders are marked <TestBadge /> and are not counted in the sales figures or as a customer.
      </p>

      <div className="mt-8 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full min-w-[1100px] text-start text-xs">
          <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500">
            <tr>
              {["Clinic", "Contact", "Country", "Phone", "Orders", "Registered", "Test account", "Admin access"].map((h) => (
                <th key={h} className="px-4 py-3 text-start font-semibold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r.userId} className="align-top">
                <td className="px-4 py-3 font-medium text-slate-900">
                  {r.clinicName ?? <span className="font-normal text-slate-400">— not filled in</span>}
                  {r.role === "admin" && (
                    <span className="ms-2 rounded-full bg-slate-900 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-white">
                      admin
                    </span>
                  )}
                  {r.test && <TestBadge className="ms-2" />}
                  {r.licenseNumber && <div className="font-normal text-slate-500">Licence {r.licenseNumber}</div>}
                </td>
                <td className="px-4 py-3">
                  {r.name}
                  <div className="text-slate-500">{r.email}</div>
                </td>
                <td className="px-4 py-3">{r.country ? countryName(r.country, "en") : "—"}</td>
                <td className="px-4 py-3">{r.phone ?? "—"}</td>
                <td className="whitespace-nowrap px-4 py-3">
                  {r.orders === 0 ? (
                    <span className="text-slate-400">none</span>
                  ) : (
                    <>
                      {r.orders} · {formatUsd(r.spentCents)} paid
                      {r.lastOrderAt && <div className="text-slate-500">last {r.lastOrderAt.toISOString().slice(0, 10)}</div>}
                    </>
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-slate-500">{r.registeredAt.toISOString().slice(0, 10)}</td>
                <td className="px-4 py-3">
                  <TestAccountControl userId={r.userId} isTest={r.test} />
                </td>
                <td className="w-56 px-4 py-3">
                  <RoleControl userId={r.userId} email={r.email} isAdmin={r.role === "admin"} isSelf={r.userId === admin.id} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
