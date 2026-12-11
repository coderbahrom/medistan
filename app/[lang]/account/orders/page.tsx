import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Navbar } from "@/components/navbar";
import { getNavMenu } from "@/lib/nav-menu";
import { OrderList } from "@/components/store/order-list";
import { ACCOUNTS_ENABLED } from "@/lib/accounts";
import { getSessionUser } from "@/lib/auth";
import { getOrdersForUser } from "@/lib/orders";
import { getDictionary, hasLocale } from "../../dictionaries";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function OrdersPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!ACCOUNTS_ENABLED || !hasLocale(lang)) notFound();
  const user = await getSessionUser();
  if (!user) redirect(`/${lang}/login`);

  const dict = await getDictionary(lang);
  const t = dict.orders;
  const list = await getOrdersForUser(user.id);

  return (
    <main className="min-h-screen bg-white text-slate-900 antialiased">
      <Navbar lang={lang} t={dict.nav} menu={await getNavMenu(lang)} />
      <section className="bg-linear-to-b from-slate-50/60 to-white px-6 py-14 lg:py-20">
        <div className="mx-auto w-full max-w-3xl">
          <h1 className="font-serif text-3xl font-normal tracking-tight text-slate-900 lg:text-4xl">{t.ordersTitle}</h1>

          {list.length === 0 ? (
            <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-10 text-center">
              <p className="font-serif text-xl italic text-slate-500">{t.noOrders}</p>
              <Link href={`/${lang}/products`} className="mt-4 inline-block text-sm font-medium text-slate-900 underline underline-offset-4">
                {dict.store.browseProducts}
              </Link>
            </div>
          ) : (
            <div className="mt-8">
              <OrderList orders={list} lang={lang} t={t} />
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
