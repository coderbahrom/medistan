import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { productVariants } from "@/db/schema";
import { requireAdmin } from "@/lib/admin";
import { getProducts, isStoredCatalogue } from "@/lib/catalogue";

export const metadata: Metadata = { title: "Products" };
export const dynamic = "force-dynamic";

export default async function AdminProductsPage() {
  await requireAdmin();
  const [stored, products] = await Promise.all([isStoredCatalogue(), getProducts("en", { includeHidden: true })]);

  const ids = products.flatMap((p) => (p.sizes ?? []).map((s) => s.id));
  const priced = new Set(
    ids.length
      ? (
          await getDb()
            .select({ id: productVariants.id, price: productVariants.priceUsdCents })
            .from(productVariants)
            .where(inArray(productVariants.id, ids))
        )
          .filter((v) => v.price !== null)
          .map((v) => v.id)
      : []
  );
  const hidden = products.filter((p) => p.published === false).length;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-normal tracking-tight">Products</h1>
          <p className="mt-2 text-sm text-slate-600">
            {products.length} product{products.length === 1 ? "" : "s"}
            {hidden > 0 && ` · ${hidden} hidden`}
          </p>
        </div>
        {stored && (
          <Link
            href="/admin/products/new"
            className="flex h-10 items-center rounded-full bg-slate-900 px-5 text-sm font-medium text-white hover:bg-slate-800"
          >
            Add product
          </Link>
        )}
      </div>

      {!stored && (
        <p className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          The catalogue has not been copied into the database yet, so it cannot be edited here. Run{" "}
          <code className="font-mono text-xs">npm run db:seed</code> once (a deploy does it).
        </p>
      )}

      <div className="mt-8 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full min-w-[720px] text-start text-xs">
          <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500">
            <tr>
              {["Product", "Category", "Sizes", "On the site", ""].map((h, i) => (
                <th key={i} className="px-4 py-3 text-start font-semibold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {products.map((p) => {
              const sizes = p.sizes ?? [];
              const withPrice = sizes.filter((s) => priced.has(s.id)).length;
              return (
                <tr key={p.slug} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="relative h-11 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-50">
                        <Image src={p.image} alt="" fill sizes="64px" className="object-contain p-1" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900">{p.name}</div>
                        <div className="text-slate-500">{p.subcategory}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">{p.category === "bone-graft" ? "Bone graft" : "Membrane"}</td>
                  <td className="px-4 py-3">
                    {sizes.length === 0 ? (
                      <span className="text-amber-700">no sizes</span>
                    ) : (
                      <>
                        {sizes.length} · {withPrice} priced
                      </>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {p.published === false ? (
                      <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">Hidden</span>
                    ) : (
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">Visible</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-end">
                    {stored && (
                      <Link href={`/admin/products/${p.slug}`} className="font-medium text-slate-900 underline-offset-4 hover:underline">
                        Edit
                      </Link>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
