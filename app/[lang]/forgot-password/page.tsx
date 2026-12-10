import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Navbar } from "@/components/navbar";
import { buildNavMenu } from "@/lib/nav-menu";
import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotPasswordForm } from "@/components/auth/password-forms";
import { ACCOUNTS_ENABLED } from "@/lib/accounts";
import { getDictionary, hasLocale } from "../dictionaries";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function ForgotPasswordPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!ACCOUNTS_ENABLED || !hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);

  return (
    <main className="min-h-screen bg-white text-slate-900 antialiased">
      <Navbar lang={lang} t={dict.nav} menu={buildNavMenu(dict.catalog)} />
      <AuthShell title={dict.auth.forgotTitle} subtitle={dict.auth.forgotSubtitle}>
        <ForgotPasswordForm lang={lang} t={dict.auth} />
      </AuthShell>
    </main>
  );
}
