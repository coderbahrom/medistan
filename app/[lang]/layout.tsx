import type { Metadata } from "next";
import { Inter, Fraunces } from "next/font/google";
import Script from "next/script";
import "../globals.css";
import { getDictionary, hasLocale, locales } from "./dictionaries";
import { notFound } from "next/navigation";
import { WhatsAppTracking } from "@/components/whatsapp-tracking";
import { ConsentBanner } from "@/components/consent-banner";
import { OwnVisitsWatch } from "@/components/own-visits";
import { ACCOUNTS_ENABLED } from "@/lib/accounts";
import { GA_ID, OWN_VISITS_COOKIE } from "@/lib/analytics";
import { CONSENT_KEY, CONSENT_REQUIRED_REGIONS } from "@/lib/consent";
import {
  SITE_URL,
  OG_LOCALE,
  alternatesFor,
  localeUrl,
  ogAlternateLocales,
} from "@/lib/seo";

const sans = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const serif = Fraunces({
  subsets: ["latin"],
  variable: "--font-serif",
  display: "swap",
  axes: ["SOFT", "opsz"],
});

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
  const dict = await getDictionary(locale);
  const t = dict.seo;

  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: t.homeTitle,
      template: "%s | Medistan",
    },
    description: t.homeDescription,
    alternates: alternatesFor(locale),
    keywords: [
      "bone allograft",
      "bovine xenograft",
      "pericardium membrane",
      "collagen membrane",
      "dental regeneration",
      "GBR membrane",
      "GTR membrane",
      "socket preservation",
      "sinus lift material",
      "ridge augmentation",
      "dental bone graft wholesale",
      "Korean dental supplies",
      "oral surgery materials B2B",
    ],
    openGraph: {
      type: "website",
      locale: OG_LOCALE[locale],
      alternateLocale: ogAlternateLocales(locale),
      url: localeUrl(locale),
      siteName: "Medistan",
      title: t.homeTitle,
      description: t.homeDescription,
      images: [
        {
          url: "/og/home.jpg",
          width: 1200,
          height: 630,
          alt: "Medistan — Dental Regenerative Materials",
        },
      ],
    },
    // Only the card type is set here. Title, description and image are left
    // out so each page's Twitter card follows that page's own Open Graph data
    // instead of inheriting the home page's.
    twitter: { card: "summary_large_image" },
  };
}

export default async function LangLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();

  const dir = lang === "ar" ? "rtl" : "ltr";
  const dict = await getDictionary(lang);

  return (
    <html
      lang={lang}
      dir={dir}
      className={`${sans.variable} ${serif.variable}`}
    >
      <body className="font-sans">
        {/* Each page receives `lang` via params and loads its own dictionary. */}
        {children}
        <WhatsAppTracking />
        {ACCOUNTS_ENABLED && <OwnVisitsWatch />}
        <ConsentBanner t={dict.consent} privacy={{ href: `/${lang}/privacy`, label: dict.privacy.linkLabel }} />
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
          strategy="afterInteractive"
        />
        {/* Cookies start switched off where consent is required. A choice the
            visitor made earlier is applied before the first page view is sent. */}
        <Script id="gtag-init" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('consent', 'default', {
              analytics_storage: 'denied',
              ad_storage: 'denied',
              ad_user_data: 'denied',
              ad_personalization: 'denied',
              region: ${JSON.stringify(CONSENT_REQUIRED_REGIONS)}
            });
            try {
              var choice = localStorage.getItem(${JSON.stringify(CONSENT_KEY)});
              if (choice === 'granted' || choice === 'denied') {
                gtag('consent', 'update', { analytics_storage: choice });
              }
            } catch (e) {}
            // The shop's own people are not visitors: see lib/analytics.ts.
            if (('; ' + document.cookie + ';').indexOf('; ${OWN_VISITS_COOKIE}=1;') !== -1) {
              window['ga-disable-${GA_ID}'] = true;
            }
            gtag('js', new Date());
            gtag('config', '${GA_ID}');
          `}
        </Script>
      </body>
    </html>
  );
}
