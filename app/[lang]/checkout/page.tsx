import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Navbar } from "@/components/navbar";
import { getNavMenu } from "@/lib/nav-menu";
import { CheckoutForm } from "@/components/store/checkout-form";
import { ACCOUNTS_ENABLED } from "@/lib/accounts";
import { getSessionUser } from "@/lib/auth";
import { listCountries } from "@/lib/countries";
import { formatUsd } from "@/lib/order-shared";
import { getClinicProfile } from "@/lib/profile";
import { getMinimumOrderCents } from "@/lib/settings";
import { getCart } from "@/lib/store";
import { getDictionary, hasLocale } from "../dictionaries";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!ACCOUNTS_ENABLED || !hasLocale(lang)) notFound();

  const user = await getSessionUser();
  if (!user) redirect(`/${lang}/login`);
  const profile = await getClinicProfile(user.id);
  if (!profile) redirect(`/${lang}/account`);

  const cart = await getCart(user.id);
  const lines = cart.lines.filter((l) => l.lineTotalCents !== null);
  // Nothing that can be ordered — the cart page explains why.
  if (lines.length === 0) redirect(`/${lang}/cart`);
  // Too small to send — the cart page says how much is missing.
  if (cart.totalCents < (await getMinimumOrderCents())) redirect(`/${lang}/cart`);

  const dict = await getDictionary(lang);
  const t = dict.orders;

  return (
    <main className="min-h-screen bg-white text-slate-900 antialiased">
      <Navbar lang={lang} t={dict.nav} menu={await getNavMenu(lang)} />
      <section className="bg-linear-to-b from-slate-50/60 to-white px-6 py-14 lg:py-20">
        <div className="mx-auto w-full max-w-5xl">
          <h1 className="font-serif text-3xl font-normal tracking-tight text-slate-900 lg:text-4xl">{t.checkoutTitle}</h1>

          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-3">
              <CheckoutForm
                lang={lang}
                t={{ ...t, clinicName: dict.auth.clinicName, phone: dict.auth.phone, country: dict.auth.country, countryPlaceholder: dict.auth.countryPlaceholder }}
                countries={listCountries(lang)}
                defaults={{ recipientName: user.name, clinicName: profile.clinicName, phone: profile.phone, country: profile.country }}
              />
            </div>

            <aside className="h-fit rounded-2xl border border-slate-200 bg-slate-50/60 p-6 lg:col-span-2">
              <h2 className="text-sm font-semibold text-slate-900">{t.orderSummary}</h2>
              <ul className="mt-4 divide-y divide-slate-200 text-sm">
                {lines.map((l) => (
                  <li key={l.variantId} className="flex items-start justify-between gap-4 py-3">
                    <div className="min-w-0">
                      <div className="font-medium text-slate-900"><bdi>{l.productName}</bdi></div>
                      <div className="text-xs text-slate-500"><bdi>{l.label}</bdi> × {l.quantity}</div>
                    </div>
                    <div className="shrink-0 font-medium">{formatUsd(l.lineTotalCents!)}</div>
                  </li>
                ))}
              </ul>
              <dl className="mt-4 space-y-2 border-t border-slate-200 pt-4 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-600">{dict.store.subtotal}</dt>
                  <dd className="font-medium">{formatUsd(cart.totalCents)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">{t.shipping}</dt>
                  <dd className="text-slate-500">{t.shippingTbc}</dd>
                </div>
              </dl>
            </aside>
          </div>
        </div>
      </section>
    </main>
  );
}
