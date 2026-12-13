import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductEditor } from "@/components/admin/product-editor";
import { requireAdmin } from "@/lib/admin";
import { getEditorOptions, getProductDraft } from "@/lib/admin-products";

export const metadata: Metadata = { title: "Edit product" };
export const dynamic = "force-dynamic";

export default async function EditProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ created?: string }>;
}) {
  await requireAdmin();
  const { slug } = await params;
  const [stored, options, query] = await Promise.all([getProductDraft(slug), getEditorOptions(), searchParams]);
  if (!stored) notFound();
  const { draft, version } = stored;

  return (
    <>
      <Link href="/admin/products" className="text-xs font-medium text-slate-600 underline-offset-4 hover:text-slate-900 hover:underline">
        ← Products
      </Link>
      <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h1 className="font-serif text-3xl font-normal tracking-tight">{draft.name}</h1>
        {draft.published ? (
          <Link href={`/en/products/${draft.slug}`} target="_blank" className="text-xs font-medium text-slate-600 underline-offset-4 hover:text-slate-900 hover:underline">
            View on the site ↗
          </Link>
        ) : (
          <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">Hidden</span>
        )}
      </div>
      {query.created === "1" && (
        <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          Product created. It is hidden until you tick “Visible on the site”. Set its prices on the{" "}
          <Link href="/admin/prices" className="font-medium underline underline-offset-4">Prices &amp; stock page</Link>.
        </p>
      )}
      <ProductEditor mode="update" initial={draft} version={version} options={options} />
    </>
  );
}
