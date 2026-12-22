import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { Navbar } from "@/components/navbar";
import { buttonVariants } from "@/components/ui/button";
import { ADDRESS_LINES, CONTACT } from "@/lib/contact";
import { getNavMenu } from "@/lib/nav-menu";
import { alternatesFor, localeUrl, OG_LOCALE, ogAlternateLocales } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { waMsg } from "@/lib/whatsapp";
import { getDictionary, hasLocale, locales } from "../dictionaries";

export async function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const locale = hasLocale(lang) ? lang : "en";
  const t = (await getDictionary(locale)).seo;
  return {
    title: t.contactTitle,
    description: t.contactDescription,
    alternates: alternatesFor(locale, "/contact"),
    openGraph: {
      title: `${t.contactTitle} | Medistan`,
      description: t.contactDescription,
      url: localeUrl(locale, "/contact"),
      locale: OG_LOCALE[locale],
      alternateLocale: ogAlternateLocales(locale),
      images: [{ url: "/og/home.jpg", width: 1200, height: 630 }],
    },
  };
}

export default async function ContactPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const t = dict.contact;

  const card = "rounded-2xl border border-slate-200 bg-white p-6";
  const label = "text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500";
  const icon = "flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-white";

  return (
    <main className="min-h-screen bg-white text-slate-900 antialiased">
      <Navbar lang={lang} t={dict.nav} menu={await getNavMenu(lang)} />

      <section className="border-b border-slate-200/80 bg-linear-to-b from-slate-50/60 to-white py-14 lg:py-20">
        <div className="mx-auto max-w-5xl px-6 lg:px-10">
          <h1 className="font-serif text-4xl font-normal leading-tight tracking-tight text-slate-900 lg:text-5xl">
            {t.title}
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-600">{t.intro}</p>
          <p className="mt-2 text-sm text-slate-500">{t.replyLanguage}</p>
        </div>
      </section>

      <section className="py-12 lg:py-16">
        <div className="mx-auto grid max-w-5xl grid-cols-1 gap-5 px-6 sm:grid-cols-2 lg:px-10">
          <div className={cn(card, "sm:col-span-2")}>
            <div className="flex flex-wrap items-center justify-between gap-5">
              <div className="flex items-start gap-4">
                <div className={cn(icon, "bg-[#25D366]")}>
                  <MessageCircle className="h-5 w-5" strokeWidth={2} />
                </div>
                <div>
                  <div className={label}>WhatsApp</div>
                  <p className="mt-1 text-sm text-slate-700">{t.whatsappBody}</p>
                </div>
              </div>
              <a
                href={waMsg.floating}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(buttonVariants({ size: "lg" }), "h-12 rounded-full bg-slate-900 px-7 text-[15px] text-white hover:bg-slate-800")}
              >
                <MessageCircle className="me-2 h-4 w-4" />
                {dict.common.chatWhatsApp}
              </a>
            </div>
          </div>

          <div className={card}>
            <div className="flex items-start gap-4">
              <div className={icon}><Mail className="h-5 w-5" strokeWidth={1.75} /></div>
              <div className="min-w-0">
                <div className={label}>{t.emailTitle}</div>
                <a href={`mailto:${CONTACT.email}`} dir="ltr" className="mt-1 block text-sm font-medium text-slate-900 underline-offset-4 [overflow-wrap:anywhere] hover:underline sm:text-base">
                  {CONTACT.email}
                </a>
              </div>
            </div>
          </div>

          <div className={card}>
            <div className="flex items-start gap-4">
              <div className={icon}><Phone className="h-5 w-5" strokeWidth={1.75} /></div>
              <div>
                <div className={label}>{t.phoneTitle}</div>
                <a href={CONTACT.phoneHref} dir="ltr" className="mt-1 block text-base font-medium text-slate-900 underline-offset-4 hover:underline">
                  {CONTACT.phone}
                </a>
              </div>
            </div>
          </div>

          <div className={card}>
            <div className="flex items-start gap-4">
              <div className={icon}><MapPin className="h-5 w-5" strokeWidth={1.75} /></div>
              <div>
                <div className={label}>{t.locationTitle}</div>
                <address dir="ltr" className="mt-1 text-base font-medium not-italic text-slate-900">
                  {ADDRESS_LINES.map((line) => (
                    <span key={line} className="block">{line}</span>
                  ))}
                </address>
              </div>
            </div>
          </div>

          <div className={card}>
            <div className={label}>{t.dealersTitle}</div>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">{t.dealersBody}</p>
            <a
              href={waMsg.homepageQuote}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-block text-sm font-medium text-slate-900 underline underline-offset-4"
            >
              {dict.common.requestAQuote}
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}
