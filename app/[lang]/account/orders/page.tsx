import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Navbar } from "@/components/navbar";
import { buildNavMenu } from "@/lib/nav-menu";
import { OrderStatusBadge, statusLabel } from "@/components/store/order-status";
import { ACCOUNTS_ENABLED } from "@/lib/accounts";
import { getSessionUser } from "@/lib/auth";
import { fill } from "@/lib/catalog";
import { formatOrderNumber, formatUsd } from "@/lib/order-shared";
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
  const date = new Intl.DateTimeFormat(lang, { dateStyle: "medium" });

  return (
    <main className="min-h-screen bg-white text-slate-900 antialiased">
      <Navbar lang={lang} t={dict.nav} menu={buildNavMenu(dict.catalog)} />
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
            <ul className="mt-8 divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
              {list.map((o) => (
                <li key={o.id}>
                  <Link href={`/${lang}/account/orders/${o.id}`} className="flex flex-wrap items-center justify-between gap-3 p-5 hover:bg-slate-50">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">
                        {fill(t.orderNumber, { number: formatOrderNumber(o.number) })}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {fill(t.placedOn, { date: date.format(o.createdAt) })}
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <OrderStatusBadge status={o.status} label={statusLabel(o.status, t)} />
                      <span className="text-sm font-semibold">{formatUsd(o.subtotalCents + (o.shippingCents ?? 0))}</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </main>
  );
}
