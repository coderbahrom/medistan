import "server-only";
import { cache } from "react";
import { connection } from "next/server";
import { asc } from "drizzle-orm";
import { getDictionary, type Locale } from "@/app/[lang]/dictionaries";
import { products as codeProducts, type Product, type ProductSpecs } from "@/data/products";
import { getDb } from "@/db";
import { catalogProducts, productVariants, type CatalogProduct } from "@/db/schema";
import { ACCOUNTS_ENABLED } from "@/lib/accounts";
import { localizeProducts } from "@/lib/catalog";
import type { CopyFields } from "@/lib/product-record";
import { sizesOf, variantId } from "@/lib/variants";

// ---------------------------------------------------------------------------
// Where the site gets its products.
//
// With a database, the catalogue is the `products` table, edited in the admin
// section: a change there shows on the site at once, so pages that read it
// are rendered per request rather than at build time.
//
// Without one (the flag is off), or before the table has been filled by
// `npm run db:seed`, the catalogue is `data/products.ts` with the
// dictionaries' translations, exactly as before.
// ---------------------------------------------------------------------------

interface SizeRow {
  id: string;
  productSlug: string;
  label: string;
  sku: string | null;
}

/** The stored catalogue, or null when the code catalogue is in use. One read per request. */
const loadStored = cache(async (): Promise<{ rows: CatalogProduct[]; sizes: SizeRow[] } | null> => {
  if (!ACCOUNTS_ENABLED) return null;
  // The catalogue changes without a deploy: never bake it into a prerendered page.
  await connection();
  const db = getDb();
  const [rows, sizes] = await Promise.all([
    db.select().from(catalogProducts).orderBy(asc(catalogProducts.sortOrder), asc(catalogProducts.name)),
    db
      .select({
        id: productVariants.id,
        productSlug: productVariants.productSlug,
        label: productVariants.label,
        sku: productVariants.sku,
      })
      .from(productVariants)
      .orderBy(asc(productVariants.sortOrder), asc(productVariants.label)),
  ]);
  return rows.length > 0 ? { rows, sizes } : null;
});

/** True when the catalogue is the database's and can be edited in the admin section. */
export async function isStoredCatalogue(): Promise<boolean> {
  return (await loadStored()) !== null;
}

function toProduct(row: CatalogProduct, sizeRows: SizeRow[], lang: Locale): Product {
  const copy: Partial<CopyFields> = (lang === "en" ? undefined : row.translations[lang]) ?? {};
  const doc = row.doc;
  const category = row.category === "membrane" ? "membrane" : "bone-graft";
  const sizes = sizeRows.filter((s) => s.productSlug === row.slug).map(({ id, label, sku }) => ({ id, label, sku }));
  const labels = sizes.map((s) => s.label);
  const models = Object.fromEntries(sizes.filter((s) => s.sku).map((s) => [s.label, s.sku as string]));

  return {
    id: row.slug,
    slug: row.slug,
    name: row.name,
    category,
    facets: doc.facets,
    subcategory: copy.subcategory || doc.subcategory,
    composition: copy.composition || doc.composition,
    tagline: copy.tagline || doc.tagline,
    description: copy.description || doc.description,
    specs: {
      ...doc.specs,
      ...(copy.specs ?? {}),
      specType: category,
    } as unknown as ProductSpecs,
    ...(category === "bone-graft" ? { volumes: labels } : { dimensions: labels }),
    ...(doc.particleSize.length > 0 ? { particleSize: doc.particleSize.length === 1 ? doc.particleSize[0] : doc.particleSize } : {}),
    ...(doc.packaging.length > 0 ? { packaging: doc.packaging } : {}),
    ...(Object.keys(models).length > 0 ? { models } : {}),
    image: row.image,
    relatedProducts: doc.relatedProducts,
    regulatory: copy.regulatory || doc.regulatory,
    sizes,
    published: row.published,
  };
}

function withSizes(product: Product): Product {
  return {
    ...product,
    sizes: sizesOf(product).map((label) => ({
      id: variantId(product.slug, label),
      label,
      sku: product.models?.[label] ?? null,
    })),
    published: true,
  };
}

/**
 * Every product, in catalogue order, in the given language. Hidden products
 * are left out unless asked for — the admin section, and anything that has to
 * name a product a customer already has in a cart, asks for them.
 */
export async function getProducts(lang: Locale = "en", options: { includeHidden?: boolean } = {}): Promise<Product[]> {
  const stored = await loadStored();
  if (!stored) {
    const dict = await getDictionary(lang);
    return localizeProducts(codeProducts, dict.catalog).map(withSizes);
  }
  return stored.rows
    .filter((row) => options.includeHidden || row.published)
    .map((row) => toProduct(row, stored.sizes, lang));
}

export async function getProduct(
  slug: string,
  lang: Locale = "en",
  options: { includeHidden?: boolean } = {}
): Promise<Product | undefined> {
  return (await getProducts(lang, options)).find((p) => p.slug === slug);
}

/** The products a product is paired with, in its own order; unknown or hidden ones are dropped. */
export function relatedOf(product: Product, all: Product[]): Product[] {
  return product.relatedProducts
    .map((slug) => all.find((p) => p.slug === slug))
    .filter((p): p is Product => p !== undefined);
}

/** Keys of the sizes that belong to a visible product — the only ones that can be sold. */
export async function getCatalogueVariantIds(options: { includeHidden?: boolean } = {}): Promise<Set<string>> {
  const products = await getProducts("en", options);
  return new Set(products.flatMap((p) => (p.sizes ?? []).map((s) => s.id)));
}
