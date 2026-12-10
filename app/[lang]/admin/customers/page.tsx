import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { dentistProfiles, users } from "@/db/schema";
import { Navbar } from "@/components/navbar";
import { ACCOUNTS_ENABLED } from "@/lib/accounts";
import { getSessionUser } from "@/lib/auth";
import { countryName } from "@/lib/countries";
import { getDictionary, hasLocale } from "../../dictionaries";

// Internal tool: English only, never indexed, and a 404 for anyone who is not
// an admin so its existence is not advertised.
export const metadata: Metadata = { title: "Customers", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminCustomersPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!ACCOUNTS_ENABLED || !hasLocale(lang)) notFound();
  const admin = await getSessionUser();
  if (admin?.role !== "admin") notFound();

  const dict = await getDictionary(lang);
  // Every account, newest first; clinic details are missing until the buyer saves them.
  const rows = await getDb()
    .select({
      userId: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      registeredAt: users.createdAt,
      clinicName: dentistProfiles.clinicName,
      country: dentistProfiles.country,
      phone: dentistProfiles.phone,
      licenseNumber: dentistProfiles.licenseNumber,
    })
    .from(users)
    .leftJoin(dentistProfiles, eq(dentistProfiles.userId, users.id))
    .orderBy(desc(users.createdAt));

  return (
    <main className="min-h-screen bg-white text-slate-900 antialiased">
      <Navbar lang={lang} t={dict.nav} />
      <section className="px-6 py-12 lg:px-10">
        <div className="mx-auto max-w-6xl">
          <h1 className="font-serif text-3xl font-normal tracking-tight">Customers</h1>
          <p className="mt-2 text-sm text-slate-600">{rows.length} registered accounts</p>

          <div className="mt-8 overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full min-w-[720px] text-start text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500">
                <tr>
                  {["Clinic", "Contact", "Country", "Phone", "Licence no.", "Registered"].map((h) => (
                    <th key={h} className="px-4 py-3 text-start font-semibold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.userId}>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {r.clinicName ?? <span className="font-normal text-slate-400">— not filled in</span>}
                      {r.role === "admin" && (
                        <span className="ms-2 rounded-full bg-slate-900 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-white">admin</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {r.name}
                      <div className="text-slate-500" dir="ltr">{r.email}</div>
                    </td>
                    <td className="px-4 py-3">{r.country ? countryName(r.country, "en") : "—"}</td>
                    <td className="px-4 py-3" dir="ltr">{r.phone ?? "—"}</td>
                    <td className="px-4 py-3" dir="ltr">{r.licenseNumber ?? "—"}</td>
                    <td className="px-4 py-3 text-slate-500">{r.registeredAt.toISOString().slice(0, 10)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </main>
  );
}
