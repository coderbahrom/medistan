import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { Product } from "@/data/products";
import { cn } from "@/lib/utils";
import { QuickBuy, type QuickBuyCopy, type QuickBuySize } from "./quick-buy";

export interface ProductCardCopy extends QuickBuyCopy {
  boneGraft: string;
  membrane: string;
  viewDetails: string;
  quote: string;
}

/**
 * A product in a grid. Where the store is on (`sizes` is given) the card sells:
 * a size, its price and "Add to cart". Where it is off, it links to the
 * product and, for dealers, to a WhatsApp quote.
 */
export function ProductCard({
  product: p,
  lang,
  specLine,
  sizes,
  quoteHref,
  t,
}: {
  product: Product;
  lang: string;
  specLine: string;
  /** The product's sizes with prices; leave out where the store is off. */
  sizes?: QuickBuySize[];
  /** WhatsApp quote link, shown only where the store is off. */
  quoteHref?: string;
  t: ProductCardCopy;
}) {
  const href = `/${lang}/products/${p.slug}`;
  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition-shadow hover:shadow-lg hover:shadow-slate-200/60">
      <Link href={href} className="relative block aspect-square overflow-hidden bg-linear-to-b from-slate-50 to-white">
        <span className="absolute start-3 top-3 z-10 hidden rounded-full bg-slate-900 px-2.5 py-0.5 text-[10px] font-medium tracking-wider text-white uppercase sm:inline-block">
          {p.category === "bone-graft" ? t.boneGraft : t.membrane}
        </span>
        <Image
          src={p.image}
          alt={`${p.name} — ${p.subcategory}`}
          fill
          className="object-contain p-5 transition-transform duration-300 group-hover:scale-[1.03] sm:p-6"
          sizes="(max-width: 1024px) 50vw, 25vw"
        />
      </Link>

      <div className="flex flex-1 flex-col p-3.5 sm:p-5">
        <h3 className="text-[15px] font-semibold tracking-tight text-slate-900 sm:text-[17px]">
          <Link href={href} className="underline-offset-4 hover:underline">
            <bdi>{p.name}</bdi>
          </Link>
        </h3>
        <p className="mt-0.5 text-xs text-slate-500">{p.subcategory}</p>
        <p className="mt-2 hidden text-xs leading-relaxed text-slate-600 sm:block">{specLine}</p>

        <div className="mt-auto pt-4">
          {sizes && <QuickBuy sizes={sizes} lang={lang} t={t} />}
          <div className={cn("flex flex-wrap items-center justify-between gap-2", sizes && "mt-3")}>
            <Link href={href} className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 underline-offset-4 hover:text-slate-900 hover:underline">
              {t.viewDetails}
              <ArrowRight className="h-3 w-3 rtl:rotate-180" />
            </Link>
            {!sizes && quoteHref && (
              <a
                href={quoteHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center rounded-full bg-slate-900 px-4 text-xs font-medium text-white hover:bg-slate-800"
              >
                {t.quote}
              </a>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
