// ---------------------------------------------------------------------------
// Database schema (PostgreSQL, Drizzle ORM)
//
// The database holds what changes without a deploy: the catalogue (products,
// their text, photos and sizes), what can be bought, and for how much.
//
// `data/products.ts` and the dictionaries hold the original catalogue. It is
// copied into the `products` table once (`npm run db:seed`) and edited in the
// admin section from then on; the file stays as the fallback for a site that
// runs without a database.
// ---------------------------------------------------------------------------

import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  customType,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

import type { ProductDoc, ProductTranslations } from "../lib/product-record";

const bytea = customType<{ data: Buffer }>({ dataType: () => "bytea" });

/**
 * A product as it appears on the site. The columns hold what is queried or
 * sorted on; the text, specifications and filter facets are one JSON document
 * (`doc`, English) with its translations beside it.
 */
export const catalogProducts = pgTable("products", {
  /** The product's address: /products/<slug>. Never changes once created. */
  slug: text("slug").primaryKey(),
  /** Brand name — never translated. */
  name: text("name").notNull(),
  /** "bone-graft" or "membrane". */
  category: text("category").notNull(),
  /** Hidden products are kept, with their sizes and prices, but not shown or sold. */
  published: boolean("published").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  /** `/products/<file>` (shipped with the site) or `/media/<id>` (uploaded). */
  image: text("image").notNull(),
  doc: jsonb("doc").$type<ProductDoc>().notNull(),
  translations: jsonb("translations").$type<ProductTranslations>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export type CatalogProduct = typeof catalogProducts.$inferSelect;

/**
 * Uploaded photos. Kept in the database rather than on disk so that the
 * database backup is the whole backup.
 */
export const media = pgTable("media", {
  /** Random; with its extension it is the file name under /media/. */
  id: text("id").primaryKey(),
  contentType: text("content_type").notNull(),
  bytes: bytea("bytes").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * One purchasable unit of a product: Renew Oss 0.3cc, Titan Gide 20 × 30 mm.
 * `productSlug` is a slug in `products` (deliberately not a foreign key: the
 * sizes exist before the catalogue is first copied into the database).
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
    /**
     * Set by an admin when there is none left. The size stays on the site with
     * its price, marked "Out of stock", and cannot be added to a cart.
     */
    outOfStock: boolean("out_of_stock").notNull().default(false),
    /** When the stock is expected back, if known. Shown to buyers until the day has passed. */
    restockOn: date("restock_on", { mode: "string" }),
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
  /**
   * "dentist" or "admin". The first admin is made with `npm run admin:grant`;
   * after that an admin can grant or remove it under /admin/customers.
   */
  role: text("role").notNull().default("dentist"),
  /**
   * An account the shop's own people order from to try things out. Its orders
   * are marked TEST in the admin section and left out of the sales figures.
   * Set under /admin/customers.
   */
  test: boolean("test").notNull().default(false),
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

// ---------------------------------------------------------------------------
// Orders. An order is a snapshot: names, sizes, prices and the delivery
// address are copied in when it is placed, so later changes to the catalogue,
// the prices or the buyer's profile never rewrite what was ordered.
// ---------------------------------------------------------------------------

export const orderStatus = pgEnum("order_status", [
  "pending", // placed; Medistan has not confirmed it yet
  "confirmed", // confirmed with the shipping cost; the buyer has been asked to pay
  "paid",
  "shipped",
  "delivered",
  "cancelled",
]);

export const orders = pgTable(
  "orders",
  {
    /** Random id used in URLs. */
    id: text("id").primaryKey(),
    /** Human-facing sequence, shown as MD-1001. */
    number: integer("number").notNull().unique().generatedAlwaysAsIdentity({ startWith: 1001 }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    status: orderStatus("status").notNull().default("pending"),

    subtotalCents: bigint("subtotal_cents", { mode: "number" }).notNull(),
    /** Set by an admin once the shipping cost is known; NULL until then. */
    shippingCents: bigint("shipping_cents", { mode: "number" }),

    recipientName: text("recipient_name").notNull(),
    clinicName: text("clinic_name").notNull(),
    phone: text("phone").notNull(),
    country: text("country").notNull(),
    addressLine1: text("address_line1").notNull(),
    addressLine2: text("address_line2"),
    city: text("city").notNull(),
    region: text("region"),
    postalCode: text("postal_code").notNull(),
    /** Free text from the buyer. */
    note: text("note"),
    /** Language the buyer ordered in — emails about the order use it. */
    locale: text("locale").notNull().default("en"),

    /** When the order was first marked paid, by PayPal or by an admin. */
    paidAt: timestamp("paid_at", { withTimezone: true }),
    /** The PayPal checkout last started for this order, and the total it was started for. */
    paypalOrderId: text("paypal_order_id"),
    paypalAmountCents: bigint("paypal_amount_cents", { mode: "number" }),
    /** PayPal's id for the money taken, and how far it has got: COMPLETED, PENDING or REVIEW. */
    paypalCaptureId: text("paypal_capture_id"),
    paypalCaptureStatus: text("paypal_capture_status"),

    carrier: text("carrier"),
    trackingNumber: text("tracking_number"),
    shippedAt: timestamp("shipped_at", { withTimezone: true }),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),

    /**
     * Set while the order waits for stock: the day Medistan expects to have
     * it ("YYYY-MM-DD"), an optional message to the buyer, and when the buyer
     * was last told. All NULL again once the stock is in or the order ships.
     */
    delayUntil: date("delay_until", { mode: "string" }),
    delayNote: text("delay_note"),
    delayNotifiedAt: timestamp("delay_notified_at", { withTimezone: true }),
    /**
     * The buyer said at checkout that they are a dealer and want a special
     * price. It is agreed outside the site and set on the lines by an admin.
     */
    dealer: boolean("dealer").notNull().default(false),
    ...timestamps,
  },
  (t) => [index("orders_user_id_idx").on(t.userId), index("orders_status_idx").on(t.status)]
);

export const orderItems = pgTable(
  "order_items",
  {
    id: text("id").primaryKey(),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    /** Kept for reference only — deliberately not a foreign key. */
    variantId: text("variant_id").notNull(),
    productSlug: text("product_slug").notNull(),
    productName: text("product_name").notNull(),
    label: text("label").notNull(),
    sku: text("sku"),
    unitPriceCents: integer("unit_price_cents").notNull(),
    /**
     * The shop's price when the order was placed, kept once an admin has set a
     * different, agreed price on the line. NULL means the line is at the shop's price.
     */
    listUnitPriceCents: integer("list_unit_price_cents"),
    quantity: integer("quantity").notNull(),
    lineTotalCents: bigint("line_total_cents", { mode: "number" }).notNull(),
    /** The line the order is waiting for, while orders.delayUntil is set. */
    outOfStock: boolean("out_of_stock").notNull().default(false),
  },
  (t) => [
    index("order_items_order_id_idx").on(t.orderId),
    check("order_items_quantity_positive", sql`${t.quantity} > 0`),
  ]
);

// ---------------------------------------------------------------------------
// Settings an admin edits in the panel, one row per key.
// ---------------------------------------------------------------------------

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Order = typeof orders.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;
export type OrderStatus = (typeof orderStatus.enumValues)[number];

export type User = typeof users.$inferSelect;
export type DentistProfile = typeof dentistProfiles.$inferSelect;
