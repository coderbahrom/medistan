import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Navbar } from "@/components/navbar";
import { getNavMenu } from "@/lib/nav-menu";
import { ProfileForm } from "@/components/auth/profile-form";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { OrderList } from "@/components/store/order-list";
import { ACCOUNTS_ENABLED } from "@/lib/accounts";
import { getSessionUser } from "@/lib/auth";
import { fill } from "@/lib/catalog";
import { adminUrl } from "@/lib/hosts";
import { listCountries } from "@/lib/countries";
import { getOrdersForUser } from "@/lib/orders";
import { getClinicProfile } from "@/lib/profile";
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
  const [profile, orders] = await Promise.all([getClinicProfile(user.id), getOrdersForUser(user.id)]);
  // The latest few here; the rest are one click away.
  const SHOWN = 3;

  return (
    <main className="min-h-screen bg-white text-slate-900 antialiased">
      <Navbar lang={lang} t={dict.nav} menu={await getNavMenu(lang)} />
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
            <div className="flex items-center gap-3">
              {user.role === "admin" && (
                <a href={adminUrl("/admin")} className="text-xs font-medium text-slate-900 underline-offset-4 hover:underline">
                  Admin
                </a>
              )}
              <SignOutButton lang={lang} label={t.signOut} />
            </div>
          </div>

          {/* Registration normally saves these; this covers the case where it did not. */}
          {!profile && (
            <p className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
              {t.detailsMissing}
            </p>
          )}

          <div className="mt-8">
            <div className="mb-3 flex items-baseline justify-between gap-4">
              <h2 className="text-lg font-semibold tracking-tight text-slate-900">{dict.orders.ordersTitle}</h2>
              {orders.length > SHOWN && (
                <Link
                  href={`/${lang}/account/orders`}
                  className="text-xs font-medium text-slate-900 underline underline-offset-4"
                >
                  {dict.orders.backToOrders} ({orders.length})
                </Link>
              )}
            </div>
            {orders.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
                {dict.orders.noOrders}{" "}
                <Link href={`/${lang}/products`} className="font-medium text-slate-900 underline underline-offset-4">
                  {dict.store.browseProducts}
                </Link>
              </div>
            ) : (
              <OrderList orders={orders.slice(0, SHOWN)} lang={lang} t={dict.orders} />
            )}
          </div>

          <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
            <h2 className="text-lg font-semibold tracking-tight text-slate-900">{t.profileTitle}</h2>
            <p className="mt-2 mb-6 text-sm leading-relaxed text-slate-600">{t.profileIntro}</p>
            <ProfileForm t={t} lang={lang} countries={listCountries(lang)} defaults={profile} />
          </div>
        </div>
      </section>
    </main>
  );
}
