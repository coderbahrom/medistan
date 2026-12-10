"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// A not-found page gets no route params, so the language is read from the URL.
// The handful of strings live here rather than in the dictionaries for the
// same reason: there is no locale to load one with.
const COPY = {
  en: { title: "Page not found", body: "The page you are looking for does not exist or has moved.", products: "Browse products", home: "Back to home" },
  ru: { title: "Страница не найдена", body: "Страница, которую вы ищете, не существует или была перемещена.", products: "Перейти к продукции", home: "На главную" },
  de: { title: "Seite nicht gefunden", body: "Die gesuchte Seite existiert nicht oder wurde verschoben.", products: "Produkte ansehen", home: "Zur Startseite" },
  fr: { title: "Page introuvable", body: "La page que vous recherchez n'existe pas ou a été déplacée.", products: "Voir les produits", home: "Retour à l'accueil" },
  ar: { title: "الصفحة غير موجودة", body: "الصفحة التي تبحث عنها غير موجودة أو تم نقلها.", products: "تصفّح المنتجات", home: "العودة إلى الرئيسية" },
} as const;

type Lang = keyof typeof COPY;

export default function NotFound() {
  const segment = usePathname().split("/")[1] ?? "";
  const lang: Lang = segment in COPY ? (segment as Lang) : "en";
  const t = COPY[lang];

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-white px-6 text-center text-slate-900 antialiased">
      <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500">404</p>
      <h1 className="mt-4 font-serif text-4xl font-normal tracking-tight lg:text-5xl">{t.title}</h1>
      <p className="mt-4 max-w-md text-base leading-relaxed text-slate-600">{t.body}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href={`/${lang}/products`} className="inline-flex h-11 items-center rounded-full bg-slate-900 px-6 text-sm font-medium text-white hover:bg-slate-800">
          {t.products}
        </Link>
        <Link href={`/${lang}`} className="inline-flex h-11 items-center rounded-full border border-slate-300 px-6 text-sm font-medium text-slate-900 hover:bg-slate-50">
          {t.home}
        </Link>
      </div>
    </main>
  );
}
