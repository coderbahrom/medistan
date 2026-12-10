import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Navbar } from "@/components/navbar";
import { buildNavMenu } from "@/lib/nav-menu";
import { CartView } from "@/components/store/cart-view";
import { ACCOUNTS_ENABLED } from "@/lib/accounts";
import { getBuyer, getCart } from "@/lib/store";
import { getDictionary, hasLocale } from "../dictionaries";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function CartPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!ACCOUNTS_ENABLED || !hasLocale(lang)) notFound();

  const buyer = await getBuyer();
  if (buyer.state === "signed-out") redirect(`/${lang}/login`);
  // Clinic details come first: that is where the buyer declares they are a professional.
  if (buyer.state === "no-profile") redirect(`/${lang}/account`);

  const dict = await getDictionary(lang);
  const cart = await getCart(buyer.userId);

  return (
    <main className="min-h-screen bg-white text-slate-900 antialiased">
      <Navbar lang={lang} t={dict.nav} menu={buildNavMenu(dict.catalog)} />
      <section className="bg-linear-to-b from-slate-50/60 to-white px-6 py-14 lg:py-20">
        <div className="mx-auto w-full max-w-3xl">
          <h1 className="font-serif text-3xl font-normal tracking-tight text-slate-900 lg:text-4xl">
            {dict.store.cartTitle}
          </h1>
          <CartView initial={cart} lang={lang} t={{ ...dict.store, proceedToCheckout: dict.orders.proceedToCheckout }} />
        </div>
      </section>
    </main>
  );
}
