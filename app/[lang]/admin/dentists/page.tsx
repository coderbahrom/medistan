import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { dentistProfiles, users } from "@/db/schema";
import { Navbar } from "@/components/navbar";
import { ACCOUNTS_ENABLED } from "@/lib/accounts";
import { getSessionUser } from "@/lib/auth";
import { countryName } from "@/lib/countries";
import { getDictionary, hasLocale } from "../../dictionaries";
import { reviewDentist } from "./actions";

// Internal tool: English only, never indexed, and a 404 for anyone who is not
// an admin so its existence is not advertised.
export const metadata: Metadata = { title: "Dentist verification", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const BADGE = {
  pending: "bg-amber-100 text-amber-800",
  approved: "bg-emerald-100 text-emerald-800",
  rejected: "bg-red-100 text-red-800",
} as const;

export default async function AdminDentistsPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!ACCOUNTS_ENABLED || !hasLocale(lang)) notFound();
  const admin = await getSessionUser();
  if (admin?.role !== "admin") notFound();

  const dict = await getDictionary(lang);
  const rows = await getDb()
    .select({
      userId: users.id,
      name: users.name,
      email: users.email,
      clinicName: dentistProfiles.clinicName,
      country: dentistProfiles.country,
      phone: dentistProfiles.phone,
      licenseNumber: dentistProfiles.licenseNumber,
      licenseFileName: dentistProfiles.licenseFileName,
      status: dentistProfiles.status,
      reviewNote: dentistProfiles.reviewNote,
      submittedAt: dentistProfiles.updatedAt,
    })
    .from(dentistProfiles)
    .innerJoin(users, eq(users.id, dentistProfiles.userId))
    // pending first, then newest
    .orderBy(sql`${dentistProfiles.status} = 'pending' desc`, desc(dentistProfiles.updatedAt));

  const pending = rows.filter((r) => r.status === "pending").length;

  return (
    <main className="min-h-screen bg-white text-slate-900 antialiased">
      <Navbar lang={lang} t={dict.nav} />
      <section className="px-6 py-12 lg:px-10">
        <div className="mx-auto max-w-5xl">
          <h1 className="font-serif text-3xl font-normal tracking-tight">Dentist verification</h1>
          <p className="mt-2 text-sm text-slate-600">
            {rows.length} submitted · {pending} waiting for review
          </p>

          {rows.length === 0 && (
            <p className="mt-10 rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
              No one has submitted a profile yet.
            </p>
          )}

          <ul className="mt-8 space-y-4">
            {rows.map((r) => (
              <li key={r.userId} className="rounded-2xl border border-slate-200 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-semibold">{r.clinicName}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${BADGE[r.status]}`}>
                        {r.status}
                      </span>
                    </div>
                    <div className="mt-1 text-sm text-slate-600">
                      {r.name} · <span dir="ltr">{r.email}</span>
                    </div>
                  </div>
                  <a
                    href={`/api/admin/license/${r.userId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-medium text-slate-900 underline underline-offset-4"
                  >
                    Open licence document
                  </a>
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-xs sm:grid-cols-4">
                  <div><dt className="text-slate-500">Country</dt><dd className="font-medium">{countryName(r.country, "en")}</dd></div>
                  <div><dt className="text-slate-500">Phone</dt><dd className="font-medium" dir="ltr">{r.phone}</dd></div>
                  <div><dt className="text-slate-500">Licence no.</dt><dd className="font-medium" dir="ltr">{r.licenseNumber}</dd></div>
                  <div><dt className="text-slate-500">Submitted</dt><dd className="font-medium">{r.submittedAt.toISOString().slice(0, 10)}</dd></div>
                </dl>

                {r.status === "rejected" && r.reviewNote && (
                  <p className="mt-3 text-xs text-slate-600">Note sent: {r.reviewNote}</p>
                )}

                {r.status === "pending" && (
                  <form action={reviewDentist} className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                    <input type="hidden" name="userId" value={r.userId} />
                    <input
                      name="note"
                      maxLength={500}
                      placeholder="Reason, shown to the dentist if rejected"
                      className="h-9 min-w-0 flex-1 rounded-lg border border-slate-300 px-3 text-xs outline-none focus-visible:border-slate-500"
                    />
                    <button name="decision" value="approved" className="h-9 rounded-full bg-emerald-600 px-4 text-xs font-medium text-white hover:bg-emerald-700">
                      Approve
                    </button>
                    <button name="decision" value="rejected" className="h-9 rounded-full border border-red-300 px-4 text-xs font-medium text-red-700 hover:bg-red-50">
                      Reject
                    </button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>
  );
}
