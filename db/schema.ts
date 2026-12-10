// ---------------------------------------------------------------------------
// Database schema (PostgreSQL, Drizzle ORM)
//
// Product *content* — names, specs, photos, translations — stays in
// `data/products.ts` and the dictionaries, where it is versioned with the code.
// The database holds what changes without a deploy: what can be bought, and
// for how much.
// ---------------------------------------------------------------------------

import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

/**
 * One purchasable unit of a product: Renew Oss 0.3cc, Titan Gide 20 × 30 mm.
 * `productSlug` refers to a slug in `data/products.ts`.
 */
export const productVariants = pgTable(
  "product_variants",
  {
    /** `<product-slug>:<label-key>`, e.g. `renew-oss:0.3cc`. */
    id: text("id").primaryKey(),
    productSlug: text("product_slug").notNull(),
    /** Size as shown to the buyer: "0.3cc", "15 × 20 mm". */
    label: text("label").notNull(),
    /** Manufacturer's model number, when the catalogue gives one. */
    sku: text("sku"),
    /**
     * Dentist price in US cents. NULL means "price on request" — the variant
     * is listed but cannot be added to a cart.
     */
    priceUsdCents: integer("price_usd_cents"),
    active: boolean("active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [index("product_variants_product_slug_idx").on(t.productSlug)]
);

export type ProductVariant = typeof productVariants.$inferSelect;
export type NewProductVariant = typeof productVariants.$inferInsert;
