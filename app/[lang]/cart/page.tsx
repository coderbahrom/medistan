import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Navbar } from "@/components/navbar";
import { getNavMenu } from "@/lib/nav-menu";
import { CartView } from "@/components/store/cart-view";
import { DealerNote } from "@/components/dealer-note";
import { waMsg } from "@/lib/whatsapp";
import { ACCOUNTS_ENABLED } from "@/lib/accounts";
import { getMinimumOrderCents } from "@/lib/settings";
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

  // Anyone can fill a cart. Until a visitor signs in and adds clinic details it
  // lives in their browser, so there is nothing to load for them here.
  const buyer = await getBuyer();
  const dict = await getDictionary(lang);
  const [cart, minimumCents] = await Promise.all([
    buyer.state === "ok" ? getCart(buyer.userId) : null,
    getMinimumOrderCents(),
  ]);

  return (
    <main className="min-h-screen bg-white text-slate-900 antialiased">
      <Navbar lang={lang} t={dict.nav} menu={await getNavMenu(lang)} />
      <section className="bg-linear-to-b from-slate-50/60 to-white px-6 py-14 lg:py-20">
        <div className="mx-auto w-full max-w-3xl">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h1 className="font-serif text-3xl font-normal tracking-tight text-slate-900 lg:text-4xl">
              {dict.store.cartTitle}
            </h1>
            {/* An emptied cart usually means the order went through: point to where it is now. */}
            {buyer.state !== "signed-out" && (
              <Link
                href={`/${lang}/account/orders`}
                className="text-sm font-medium text-slate-900 underline underline-offset-4"
              >
                {dict.orders.myOrders}
              </Link>
            )}
          </div>
          <CartView
            initial={cart}
            viewer={buyer.state}
            minimumCents={minimumCents}
            lang={lang}
            t={{ ...dict.store, proceedToCheckout: dict.orders.proceedToCheckout, signIn: dict.auth.signIn }}
          />
          <DealerNote className="mt-10 border-t border-slate-200 pt-6" text={dict.auth.dealerNote} waHref={waMsg.dealer} />
        </div>
      </section>
    </main>
  );
}
