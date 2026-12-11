import "server-only";
import { asc, eq } from "drizzle-orm";
import { getDictionary } from "@/app/[lang]/dictionaries";
import { INDICATIONS } from "@/data/products";
import { getDb } from "@/db";
import { catalogProducts, productVariants } from "@/db/schema";
import { getProducts } from "@/lib/catalogue";
import { columnsToDraft, type ProductDraft } from "@/lib/product-record";

/** What the product editor needs besides the product itself: labels and the other products. */
export interface EditorOptions {
  /** Row labels of the specification table, as the site shows them in English. */
  specLabels: Record<string, string>;
  indications: { key: string; label: string }[];
  products: { slug: string; name: string; category: string }[];
}

export async function getEditorOptions(): Promise<EditorOptions> {
  const [dict, products] = await Promise.all([getDictionary("en"), getProducts("en", { includeHidden: true })]);
  const indications = dict.indications as Record<string, { label: string } | undefined>;
  return {
    specLabels: dict.specLabels,
    indications: INDICATIONS.map((key) => ({ key, label: indications[key]?.label ?? key })),
    products: products.map((p) => ({ slug: p.slug, name: p.name, category: p.category })),
  };
}

/** A stored product as the editor's form state, with the moment it was last saved. */
export async function getProductDraft(slug: string): Promise<{ draft: ProductDraft; version: string } | null> {
  const db = getDb();
  const [row] = await db.select().from(catalogProducts).where(eq(catalogProducts.slug, slug));
  if (!row) return null;
  const sizes = await db
    .select({ id: productVariants.id, label: productVariants.label, sku: productVariants.sku })
    .from(productVariants)
    .where(eq(productVariants.productSlug, slug))
    .orderBy(asc(productVariants.sortOrder), asc(productVariants.label));
  return {
    draft: columnsToDraft(row, sizes.map((s) => ({ id: s.id, label: s.label, sku: s.sku ?? "" }))),
    version: row.updatedAt.toISOString(),
  };
}
