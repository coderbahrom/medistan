import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Navbar } from "@/components/navbar";
import { ACCOUNTS_ENABLED } from "@/lib/accounts";
import { fill } from "@/lib/catalog";
import { ADDRESS_LINES, CONTACT } from "@/lib/contact";
import { getNavMenu } from "@/lib/nav-menu";
import { alternatesFor, localeUrl, OG_LOCALE, ogAlternateLocales } from "@/lib/seo";
import { getDictionary, hasLocale, locales } from "../dictionaries";

/**
 * The day the policy last changed. Change it whenever the wording in the
 * dictionaries changes in substance — the page shows it to readers.
 */
const UPDATED = new Date("2026-12-12T00:00:00Z");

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
  const t = (await getDictionary(locale)).privacy;
  return {
    title: t.title,
    description: t.metaDescription,
    alternates: alternatesFor(locale, "/privacy"),
    openGraph: {
      title: `${t.title} | Medistan`,
      description: t.metaDescription,
      url: localeUrl(locale, "/privacy"),
      locale: OG_LOCALE[locale],
      alternateLocale: ogAlternateLocales(locale),
      images: [{ url: "/og/home.jpg", width: 1200, height: 630 }],
    },
  };
}

type Block = {
  id: string;
  heading: string;
  paragraphs?: string[];
  items?: string[];
  after?: string[];
};

export default async function PrivacyPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const t = dict.privacy;
  const s = t.sections;

  // The policy describes what this build of the site really does. Without
  // accounts there is no store: nothing is asked for, kept or paid, so those
  // sections — and the companies involved only in them — are left out.
  const store = ACCOUNTS_ENABLED;
  const withSettings = (text: string) => fill(text, { settings: dict.consent.settings });

  const blocks: Block[] = [
    { id: "who", ...s.who },
    ...(store
      ? [
          { id: "account", ...s.account },
          { id: "orders", ...s.orders },
          { id: "payments", ...s.payments },
          { id: "emails", ...s.emails },
        ]
      : []),
    { id: "analytics", heading: s.analytics.heading, paragraphs: s.analytics.paragraphs.map(withSettings) },
    {
      id: "browser",
      heading: s.browser.heading,
      paragraphs: s.browser.paragraphs,
      items: store ? [s.browser.items.session, s.browser.items.cart, s.browser.items.consent] : [s.browser.items.consent],
      after: s.browser.after,
    },
    {
      id: "sharing",
      heading: s.sharing.heading,
      paragraphs: s.sharing.paragraphs,
      items: store
        ? [
            s.sharing.items.payment,
            s.sharing.items.couriers,
            s.sharing.items.email,
            s.sharing.items.signin,
            s.sharing.items.analytics,
            s.sharing.items.hosting,
          ]
        : [s.sharing.items.analytics, s.sharing.items.hosting],
      after: s.sharing.after,
    },
    ...(store
      ? [
          { id: "location", ...s.location },
          { id: "retention", ...s.retention },
        ]
      : []),
    {
      id: "basis",
      heading: s.basis.heading,
      paragraphs: store ? [s.basis.store, s.basis.analytics] : [s.basis.analytics],
    },
    {
      id: "rights",
      heading: s.rights.heading,
      paragraphs: store ? [s.rights.account, ...s.rights.paragraphs] : s.rights.paragraphs,
    },
    { id: "professionals", ...s.professionals },
    { id: "changes", ...s.changes },
  ];

  const updated = new Intl.DateTimeFormat(lang, { dateStyle: "long", timeZone: "UTC" }).format(UPDATED);
  const paragraph = "text-[15px] leading-relaxed text-slate-700";

  return (
    <main className="min-h-screen bg-white text-slate-900 antialiased">
      <Navbar lang={lang} t={dict.nav} menu={await getNavMenu(lang)} />

      <section className="border-b border-slate-200/80 bg-linear-to-b from-slate-50/60 to-white py-14 lg:py-20">
        <div className="mx-auto max-w-3xl px-6 lg:px-10">
          <h1 className="font-serif text-4xl font-normal leading-tight tracking-tight text-slate-900 lg:text-5xl">
            {t.title}
          </h1>
          <p className="mt-4 text-sm text-slate-500">{fill(t.updated, { date: updated })}</p>
          <div className="mt-6 space-y-3">
            {t.intro.map((text) => (
              <p key={text} className="text-base leading-relaxed text-slate-600">{text}</p>
            ))}
          </div>
        </div>
      </section>

      <section className="py-12 lg:py-16">
        <div className="mx-auto max-w-3xl space-y-10 px-6 lg:px-10">
          {blocks.map((block) => (
            <section key={block.id} aria-labelledby={`privacy-${block.id}`} className="space-y-3">
              <h2 id={`privacy-${block.id}`} className="font-serif text-2xl font-normal tracking-tight text-slate-900">
                {block.heading}
              </h2>
              {block.paragraphs?.map((text) => (
                <p key={text} className={paragraph}>{text}</p>
              ))}
              {block.items && (
                <ul className="list-disc space-y-1.5 ps-5 marker:text-slate-400">
                  {block.items.map((text) => (
                    <li key={text} className={paragraph}>{text}</li>
                  ))}
                </ul>
              )}
              {block.after?.map((text) => (
                <p key={text} className={paragraph}>{text}</p>
              ))}
            </section>
          ))}

          <section aria-labelledby="privacy-contact" className="space-y-3">
            <h2 id="privacy-contact" className="font-serif text-2xl font-normal tracking-tight text-slate-900">
              {s.contact.heading}
            </h2>
            {s.contact.paragraphs.map((text) => (
              <p key={text} className={paragraph}>{text}</p>
            ))}
            <address className="rounded-2xl border border-slate-200 bg-slate-50/60 p-5 text-[15px] not-italic leading-relaxed text-slate-700">
              <span className="block font-medium text-slate-900">Medistan</span>
              {ADDRESS_LINES.map((line) => (
                <span key={line} dir="ltr" className="block">{line}</span>
              ))}
              <a
                href={`mailto:${CONTACT.email}`}
                dir="ltr"
                className="mt-1 inline-block font-medium text-slate-900 underline underline-offset-4 hover:text-slate-700"
              >
                {CONTACT.email}
              </a>
            </address>
          </section>
        </div>
      </section>
    </main>
  );
}
