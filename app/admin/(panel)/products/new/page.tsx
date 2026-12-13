import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { max } from "drizzle-orm";
import { getDb } from "@/db";
import { catalogProducts } from "@/db/schema";
import { ProductEditor } from "@/components/admin/product-editor";
import { requireAdmin } from "@/lib/admin";
import { getEditorOptions } from "@/lib/admin-products";
import { isStoredCatalogue } from "@/lib/catalogue";
import { emptyDraft } from "@/lib/product-record";

export const metadata: Metadata = { title: "Add product" };
export const dynamic = "force-dynamic";

export default async function NewProductPage() {
  await requireAdmin();
  if (!(await isStoredCatalogue())) notFound();
  const [options, [position]] = await Promise.all([
    getEditorOptions(),
    getDb().select({ last: max(catalogProducts.sortOrder) }).from(catalogProducts),
  ]);
  // After everything that is there now; the editor lets it be moved.
  const initial = { ...emptyDraft(), sortOrder: Math.min(9999, (position?.last ?? 0) + 10) };

  return (
    <>
      <Link href="/admin/products" className="text-xs font-medium text-slate-600 underline-offset-4 hover:text-slate-900 hover:underline">
        ← Products
      </Link>
      <h1 className="mt-3 font-serif text-3xl font-normal tracking-tight">Add product</h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
        A new product starts hidden. Fill it in, save, set its prices on the Prices &amp; stock page, then tick
        “Visible on the site”.
      </p>
      <ProductEditor mode="create" initial={initial} version="new" options={options} />
    </>
  );
}
