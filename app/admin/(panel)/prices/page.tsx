import type { Metadata } from "next";
import Image from "next/image";
import { inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { productVariants } from "@/db/schema";
import { PriceForm, type PriceRow } from "@/components/admin/price-form";
import { requireAdmin } from "@/lib/admin";
import { getProducts } from "@/lib/catalogue";
import { dayFromNow } from "@/lib/order-shared";
import { centsToInput } from "@/lib/variants";

export const metadata: Metadata = { title: "Prices and stock" };
export const dynamic = "force-dynamic";

export default async function AdminPricesPage() {
  await requireAdmin();

  // Hidden products are listed too, so their prices can be set before they go on the site.
  const products = await getProducts("en", { includeHidden: true });
  const ids = products.flatMap((p) => (p.sizes ?? []).map((s) => s.id));
  const variants = ids.length
    ? await getDb().select().from(productVariants).where(inArray(productVariants.id, ids))
    : [];
  const byId = new Map(variants.map((v) => [v.id, v]));

  const priced = variants.filter((v) => v.priceUsdCents !== null).length;
  const out = variants.filter((v) => v.outOfStock).length;
  const today = dayFromNow();
  // A size with no row means the catalogue has not been copied into the database yet.
  const missing = ids.filter((id) => !byId.has(id));

  return (
    <>
      <h1 className="font-serif text-3xl font-normal tracking-tight">Prices and stock</h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
        Dentist prices in US dollars, per size. {priced} of {variants.length} sizes have a price.
        A size with no price is shown as “price on request” and cannot be ordered; a size that is
        not on sale is hidden from buyers.
      </p>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
        Tick “Out of stock” when there is none left: buyers still see the size and its price,
        marked “Out of stock”, and cannot add it to a cart until you untick it. The date is
        optional. {out === 0 ? "Nothing is marked out of stock." : `${out} size${out === 1 ? " is" : "s are"} marked out of stock now.`}
      </p>

      {missing.length > 0 && (
        <p className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {missing.length} size{missing.length === 1 ? " is" : "s are"} in the catalogue but not in the
          database yet. Run <code className="font-mono text-xs">npm run db:seed</code> to add them.
        </p>
      )}

      <div className="mt-8 space-y-6">
        {products.map((product) => {
          const rows: PriceRow[] = (product.sizes ?? [])
            .map((size) => byId.get(size.id))
            .filter((v) => v !== undefined)
            .map((v) => ({
              id: v.id,
              label: v.label,
              sku: v.sku,
              price: centsToInput(v.priceUsdCents),
              active: v.active,
              outOfStock: v.outOfStock,
              restockOn: v.restockOn ?? "",
            }));
          if (rows.length === 0) return null;

          return (
            <section key={product.slug} className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="mb-4 flex items-center gap-4">
                <div className="relative h-14 w-20 shrink-0 overflow-hidden rounded-lg bg-slate-50">
                  <Image src={product.image} alt="" fill sizes="80px" className="object-contain p-1" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-semibold tracking-tight">
                    {product.name}
                    {rows.some((r) => r.outOfStock) && (
                      <span className="ms-2 rounded-full bg-amber-100 px-2 py-0.5 align-middle text-[9px] font-semibold uppercase tracking-wider text-amber-800">
                        {rows.every((r) => r.outOfStock) ? "out of stock" : "partly out of stock"}
                      </span>
                    )}
                    {product.published === false && (
                      <span className="ms-2 rounded-full bg-slate-200 px-2 py-0.5 align-middle text-[9px] font-semibold uppercase tracking-wider text-slate-600">
                        hidden
                      </span>
                    )}
                  </h2>
                  <p className="text-xs text-slate-500">{product.subcategory}</p>
                </div>
              </div>
              <PriceForm productSlug={product.slug} productName={product.name} rows={rows} today={today} />
            </section>
          );
        })}
      </div>
    </>
  );
}
