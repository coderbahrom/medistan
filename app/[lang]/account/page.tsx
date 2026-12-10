import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { getDb } from "@/db";
import { dentistProfiles } from "@/db/schema";
import { Navbar } from "@/components/navbar";
import { ProfileForm } from "@/components/auth/profile-form";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { ACCOUNTS_ENABLED } from "@/lib/accounts";
import { getSessionUser } from "@/lib/auth";
import { fill } from "@/lib/catalog";
import { listCountries } from "@/lib/countries";
import { getDictionary, hasLocale } from "../dictionaries";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AccountPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!ACCOUNTS_ENABLED || !hasLocale(lang)) notFound();

  const user = await getSessionUser();
  if (!user) redirect(`/${lang}/login`);

  const dict = await getDictionary(lang);
  const t = dict.auth;

  const [profile] = await getDb()
    .select({ status: dentistProfiles.status, reviewNote: dentistProfiles.reviewNote })
    .from(dentistProfiles)
    .where(eq(dentistProfiles.userId, user.id));

  // No profile yet, or a rejected one that can be corrected and sent again.
  const showForm = !profile || profile.status === "rejected";

  return (
    <main className="min-h-screen bg-white text-slate-900 antialiased">
      <Navbar lang={lang} t={dict.nav} />
      <section className="bg-linear-to-b from-slate-50/60 to-white px-6 py-14 lg:py-20">
        <div className="mx-auto w-full max-w-2xl">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="font-serif text-3xl font-normal tracking-tight text-slate-900 lg:text-4xl">
                {t.accountTitle}
              </h1>
              <p className="mt-2 text-sm text-slate-600">
                {fill(t.signedInAs, { email: user.email })}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {user.role === "admin" && (
                <Link
                  href={`/${lang}/admin/dentists`}
                  className="text-xs font-medium text-slate-900 underline-offset-4 hover:underline"
                >
                  Admin
                </Link>
              )}
              <SignOutButton lang={lang} label={t.signOut} />
            </div>
          </div>

          {profile?.status === "pending" && (
            <StatusCard tone="amber" icon={<Clock className="h-5 w-5" />} title={t.pendingTitle} body={t.pendingBody} />
          )}
          {profile?.status === "approved" && (
            <StatusCard tone="emerald" icon={<CheckCircle2 className="h-5 w-5" />} title={t.approvedTitle} body={t.approvedBody} />
          )}
          {profile?.status === "rejected" && (
            <StatusCard tone="red" icon={<XCircle className="h-5 w-5" />} title={t.rejectedTitle} body={t.rejectedBody}>
              {profile.reviewNote && (
                <p className="mt-3 rounded-lg bg-white/70 px-3 py-2 text-xs">
                  <span className="font-semibold">{t.reviewNote}: </span>
                  {profile.reviewNote}
                </p>
              )}
            </StatusCard>
          )}

          {showForm && (
            <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
              <h2 className="text-lg font-semibold tracking-tight text-slate-900">{t.profileTitle}</h2>
              <p className="mt-2 mb-6 text-sm leading-relaxed text-slate-600">{t.profileIntro}</p>
              <ProfileForm t={t} countries={listCountries(lang)} />
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

const TONES = {
  amber: "border-amber-200 bg-amber-50 text-amber-900",
  emerald: "border-emerald-200 bg-emerald-50 text-emerald-900",
  red: "border-red-200 bg-red-50 text-red-900",
} as const;

function StatusCard({
  tone,
  icon,
  title,
  body,
  children,
}: {
  tone: keyof typeof TONES;
  icon: React.ReactNode;
  title: string;
  body: string;
  children?: React.ReactNode;
}) {
  return (
    <div className={`mt-8 rounded-2xl border p-6 ${TONES[tone]}`}>
      <div className="flex items-start gap-3">
        <span className="mt-0.5 shrink-0">{icon}</span>
        <div className="min-w-0">
          <h2 className="text-base font-semibold">{title}</h2>
          <p className="mt-1 text-sm leading-relaxed opacity-90">{body}</p>
          {children}
        </div>
      </div>
    </div>
  );
}
