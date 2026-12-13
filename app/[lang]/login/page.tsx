import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Navbar } from "@/components/navbar";
import { getNavMenu } from "@/lib/nav-menu";
import { AuthForm } from "@/components/auth/auth-form";
import { AuthShell } from "@/components/auth/auth-shell";
import { ACCOUNTS_ENABLED } from "@/lib/accounts";
import { waMsg } from "@/lib/whatsapp";
import { DealerNote } from "@/components/dealer-note";
import { getDictionary, hasLocale } from "../dictionaries";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function LoginPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!ACCOUNTS_ENABLED || !hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);

  return (
    <main className="min-h-screen bg-white text-slate-900 antialiased">
      <Navbar lang={lang} t={dict.nav} menu={await getNavMenu(lang)} />
      <AuthShell
        title={dict.auth.loginTitle}
        subtitle={dict.auth.loginSubtitle}
        footnote={
          <DealerNote className="justify-center text-start" text={dict.auth.dealerNote} waHref={waMsg.dealer} />
        }
      >
        <AuthForm mode="login" lang={lang} t={dict.auth} />
      </AuthShell>
    </main>
  );
}
