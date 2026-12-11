// Copies the original catalogue — `data/products.ts` with the dictionaries'
// translations — into the database, once.
//
// It runs on every deploy and is safe to re-run: as soon as the `products`
// table holds anything, the catalogue belongs to the admin section and this
// script changes nothing. It never touches a price.

import "dotenv/config";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { count, notInArray, sql } from "drizzle-orm";
import { products, specKeysOf } from "../data/products";
import { EDIT_LOCALES, type CopyFields, type ProductDoc, type ProductTranslations } from "../lib/product-record";
import { sizesOf, variantId } from "../lib/variants";
import { getDb, getPool } from "./index";
import { catalogProducts, productVariants, type NewProductVariant } from "./schema";

interface DictionaryFile {
  catalog?: Record<string, Partial<CopyFields> | undefined>;
  productDetail?: { certLine?: string };
}

function dictionary(locale: string): DictionaryFile {
  return JSON.parse(readFileSync(join(__dirname, "..", "dictionaries", `${locale}.json`), "utf8"));
}

/** Keeps the specification rows the category has, as plain text. */
function specsOf(source: Record<string, unknown> | undefined, keys: readonly string[]): Record<string, string> {
  const specs: Record<string, string> = {};
  for (const key of keys) {
    const value = source?.[key];
    if (typeof value === "string" && value) specs[key] = value;
  }
  return specs;
}

async function main() {
  const db = getDb();
  const [{ n }] = await db.select({ n: count() }).from(catalogProducts);
  if (n > 0) {
    console.log(`Catalogue: ${n} products, managed in /admin/products. Nothing to import.`);
    await getPool().end();
    return;
  }

  const english = dictionary("en");
  const translated = Object.fromEntries(EDIT_LOCALES.map((locale) => [locale, dictionary(locale)]));

  const productRows = products.map((product, position) => {
    const keys = specKeysOf(product.category);
    const doc: ProductDoc = {
      subcategory: product.subcategory,
      composition: product.composition,
      tagline: product.tagline,
      description: product.description,
      // Until now one site-wide line; from here on each product carries its own.
      regulatory: english.productDetail?.certLine ?? "",
      specs: specsOf(product.specs as unknown as Record<string, unknown>, keys),
      facets: product.facets,
      particleSize: product.particleSize === undefined ? [] : [product.particleSize].flat(),
      packaging: product.packaging ?? [],
      relatedProducts: product.relatedProducts,
    };

    const translations: ProductTranslations = {};
    for (const locale of EDIT_LOCALES) {
      const copy = translated[locale].catalog?.[product.slug];
      const regulatory = translated[locale].productDetail?.certLine;
      const kept: Partial<CopyFields> = {};
      if (copy?.subcategory) kept.subcategory = copy.subcategory;
      if (copy?.composition) kept.composition = copy.composition;
      if (copy?.tagline) kept.tagline = copy.tagline;
      if (copy?.description) kept.description = copy.description;
      if (regulatory) kept.regulatory = regulatory;
      const specs = specsOf(copy?.specs, keys);
      if (Object.keys(specs).length > 0) kept.specs = specs;
      if (Object.keys(kept).length > 0) translations[locale] = kept;
    }

    return {
      slug: product.slug,
      name: product.name,
      category: product.category,
      published: true,
      sortOrder: (position + 1) * 10,
      image: product.image,
      doc,
      translations,
    };
  });

  const sizeRows: NewProductVariant[] = products.flatMap((product) =>
    sizesOf(product).map((label, i) => ({
      id: variantId(product.slug, label),
      productSlug: product.slug,
      label,
      sku: product.models?.[label] ?? null,
      sortOrder: i,
    }))
  );

  const retired = await db.transaction(async (tx) => {
    await tx.insert(catalogProducts).values(productRows);
    await tx
      .insert(productVariants)
      .values(sizeRows)
      .onConflictDoUpdate({
        target: productVariants.id,
        set: {
          label: sql`excluded.label`,
          sku: sql`excluded.sku`,
          sortOrder: sql`excluded.sort_order`,
        },
      });
    // Sizes that left the catalogue earlier were only switched off. Every row
    // is a size of a product from now on, so they go.
    return tx
      .delete(productVariants)
      .where(notInArray(productVariants.id, sizeRows.map((r) => r.id)))
      .returning({ id: productVariants.id });
  });

  console.log(`Catalogue copied into the database: ${productRows.length} products, ${sizeRows.length} sizes.`);
  if (retired.length > 0) console.log(`Removed sizes no longer in the catalogue: ${retired.map((r) => r.id).join(", ")}`);
  await getPool().end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
