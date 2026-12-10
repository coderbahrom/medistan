import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Navbar } from "@/components/navbar";
import { buildNavMenu } from "@/lib/nav-menu";
import { AuthForm } from "@/components/auth/auth-form";
import { AuthShell } from "@/components/auth/auth-shell";
import { ACCOUNTS_ENABLED } from "@/lib/accounts";
import { listCountries } from "@/lib/countries";
import { waMsg } from "@/lib/whatsapp";
import { getDictionary, hasLocale } from "../dictionaries";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function RegisterPage({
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
      <AuthShell
        title={dict.auth.registerTitle}
        subtitle={dict.auth.registerSubtitle}
        footnote={
          <a href={waMsg.floating} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:underline">
            {dict.auth.dealerNote}
          </a>
        }
      >
        <AuthForm mode="register" lang={lang} t={dict.auth} countries={listCountries(lang)} />
      </AuthShell>
    </main>
  );
}
