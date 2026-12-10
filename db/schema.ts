// ---------------------------------------------------------------------------
// Database schema (PostgreSQL, Drizzle ORM)
//
// Product *content* — names, specs, photos, translations — stays in
// `data/products.ts` and the dictionaries, where it is versioned with the code.
// The database holds what changes without a deploy: what can be bought, and
// for how much.
// ---------------------------------------------------------------------------

import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  primaryKey,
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

// ---------------------------------------------------------------------------
// Accounts — the four tables Better Auth reads and writes. Property names are
// the field names it expects; do not rename them without changing lib/auth.ts.
// ---------------------------------------------------------------------------

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  /** "dentist" or "admin". Only `npm run admin:grant` changes it. */
  role: text("role").notNull().default("dentist"),
  ...timestamps,
});

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    ...timestamps,
  },
  (t) => [index("sessions_user_id_idx").on(t.userId)]
);

export const accounts = pgTable(
  "accounts",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    /** Password hash for the email-and-password provider. */
    password: text("password"),
    ...timestamps,
  },
  (t) => [index("accounts_user_id_idx").on(t.userId)]
);

export const verifications = pgTable(
  "verifications",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ...timestamps,
  },
  (t) => [index("verifications_identifier_idx").on(t.identifier)]
);

// ---------------------------------------------------------------------------
// Clinic details — who the buyer is and where orders go. There is no manual
// review: an account can see prices and order as soon as this row exists,
// which requires the buyer to declare that they are a dental professional.
// ---------------------------------------------------------------------------

export const dentistProfiles = pgTable("dentist_profiles", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  clinicName: text("clinic_name").notNull(),
  /** ISO 3166-1 alpha-2, e.g. "AE". */
  country: text("country").notNull(),
  phone: text("phone").notNull(),
  /** Self-declared and optional; nobody verifies it. */
  licenseNumber: text("license_number"),
  /** When the buyer ticked "I am a licensed dental professional". */
  professionalConfirmedAt: timestamp("professional_confirmed_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  ...timestamps,
});

// ---------------------------------------------------------------------------
// Cart — one row per size a buyer has picked. Kept in the database rather
// than the browser so it follows the account across devices.
// ---------------------------------------------------------------------------

export const cartItems = pgTable(
  "cart_items",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    variantId: text("variant_id")
      .notNull()
      .references(() => productVariants.id, { onDelete: "cascade" }),
    quantity: integer("quantity").notNull(),
    ...timestamps,
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.variantId] }),
    check("cart_items_quantity_positive", sql`${t.quantity} > 0`),
  ]
);

export type User = typeof users.$inferSelect;
export type DentistProfile = typeof dentistProfiles.$inferSelect;
