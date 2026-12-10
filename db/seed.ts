// Syncs `product_variants` with the sizes listed in `data/products.ts`.
//
// Safe to re-run: it never touches a price. Sizes that exist in the catalogue
// are inserted or have their label, model number and order refreshed; sizes
// that have left the catalogue are switched off rather than deleted, so an
// order that references one keeps its history.

import "dotenv/config";
import { notInArray, sql } from "drizzle-orm";
import { products } from "../data/products";
import { getDb, getPool } from "./index";
import { productVariants, type NewProductVariant } from "./schema";

/** "15 × 20 mm" → "15x20mm", "0.3cc" → "0.3cc" */
function labelKey(label: string): string {
  return label.toLowerCase().replace(/×/g, "x").replace(/\s+/g, "");
}

async function main() {
  const rows: NewProductVariant[] = products.flatMap((product) => {
    const sizes = product.volumes ?? product.dimensions ?? [];
    return sizes.map((label, i) => ({
      id: `${product.slug}:${labelKey(label)}`,
      productSlug: product.slug,
      label,
      sku: product.models?.[label] ?? null,
      sortOrder: i,
    }));
  });

  const db = getDb();

  await db
    .insert(productVariants)
    .values(rows)
    .onConflictDoUpdate({
      target: productVariants.id,
      set: {
        label: sql`excluded.label`,
        sku: sql`excluded.sku`,
        sortOrder: sql`excluded.sort_order`,
      },
    });

  const retired = await db
    .update(productVariants)
    .set({ active: false })
    .where(notInArray(productVariants.id, rows.map((r) => r.id)))
    .returning({ id: productVariants.id });

  console.log(`Variants in catalogue: ${rows.length}.`);
  if (retired.length > 0) {
    console.log(`Switched off (no longer in catalogue): ${retired.map((r) => r.id).join(", ")}`);
  }
  await getPool().end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
