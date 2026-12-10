import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Navbar } from "@/components/navbar";
import { buildNavMenu } from "@/lib/nav-menu";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/password-forms";
import { ACCOUNTS_ENABLED } from "@/lib/accounts";
import { getDictionary, hasLocale } from "../dictionaries";

export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

export default async function ResetPasswordPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ token?: string; error?: string }>;
}) {
  const { lang } = await params;
  if (!ACCOUNTS_ENABLED || !hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  // The emailed link lands here with ?token=…, or ?error=… when it has expired.
  const { token, error } = await searchParams;

  return (
    <main className="min-h-screen bg-white text-slate-900 antialiased">
      <Navbar lang={lang} t={dict.nav} menu={buildNavMenu(dict.catalog)} />
      <AuthShell title={dict.auth.resetTitle} subtitle="">
        <ResetPasswordForm lang={lang} token={error ? null : (token ?? null)} t={dict.auth} />
      </AuthShell>
    </main>
  );
}
