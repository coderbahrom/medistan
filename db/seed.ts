// Seeds one variant per size of every product in `data/products.ts`.
// Idempotent: existing rows are left alone, so prices set later survive a re-run.

import "dotenv/config";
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
      sortOrder: i,
    }));
  });

  const inserted = await getDb()
    .insert(productVariants)
    .values(rows)
    .onConflictDoNothing()
    .returning({ id: productVariants.id });

  console.log(
    `Variants in catalogue: ${rows.length}. Newly inserted: ${inserted.length}.`
  );
  await getPool().end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
