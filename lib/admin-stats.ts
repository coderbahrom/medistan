import "server-only";
import { and, count, desc, eq, gte, inArray, isNull, max, ne, sql, sum } from "drizzle-orm";
import { getDb } from "@/db";
import { cartItems, dentistProfiles, orderItems, orders, productVariants, users } from "@/db/schema";
import { getCatalogueVariantIds, getProducts } from "@/lib/catalogue";

// Read-only figures for the admin section. Money is in US cents throughout.

/** Statuses that count as a sale: the order was paid for. */
const SOLD = ["paid", "shipped", "delivered"] as const;

/**
 * Orders the sales figures are made of: paid for, and not placed from one of
 * the shop's own test accounts. Use with a join on `users`.
 */
const realSale = and(inArray(orders.status, SOLD), eq(users.test, false));

/** Accounts counted as customers: neither an admin nor a test account. */
const realCustomer = and(ne(users.role, "admin"), eq(users.test, false));

export interface OpenCart {
  userId: string;
  name: string;
  email: string;
  clinicName: string | null;
  country: string | null;
  phone: string | null;
  /** One of the shop's own test accounts. */
  test: boolean;
  lines: { productName: string; label: string; quantity: number; lineTotalCents: number | null }[];
  units: number;
  /** Lines that can still be bought, at today's prices. */
  totalCents: number;
  updatedAt: Date;
}

/**
 * Carts that have not become an order — the "drafts". Only signed-in
 * customers appear: a visitor's cart lives in their own browser until they
 * sign in, so the site never sees it.
 */
export async function getOpenCarts(): Promise<OpenCart[]> {
  const [inCatalogue, products] = await Promise.all([
    getCatalogueVariantIds(),
    getProducts("en", { includeHidden: true }),
  ]);
  const rows = await getDb()
    .select({
      userId: users.id,
      name: users.name,
      email: users.email,
      test: users.test,
      clinicName: dentistProfiles.clinicName,
      country: dentistProfiles.country,
      phone: dentistProfiles.phone,
      variantId: cartItems.variantId,
      quantity: cartItems.quantity,
      updatedAt: cartItems.updatedAt,
      productSlug: productVariants.productSlug,
      label: productVariants.label,
      priceUsdCents: productVariants.priceUsdCents,
      active: productVariants.active,
    })
    .from(cartItems)
    .innerJoin(users, eq(users.id, cartItems.userId))
    .innerJoin(productVariants, eq(productVariants.id, cartItems.variantId))
    .leftJoin(dentistProfiles, eq(dentistProfiles.userId, users.id))
    .orderBy(desc(cartItems.updatedAt));

  const carts = new Map<string, OpenCart>();
  for (const row of rows) {
    const product = products.find((p) => p.slug === row.productSlug);
    if (!product) continue;
    let cart = carts.get(row.userId);
    if (!cart) {
      cart = {
        userId: row.userId,
        name: row.name,
        email: row.email,
        clinicName: row.clinicName,
        country: row.country,
        phone: row.phone,
        test: row.test,
        lines: [],
        units: 0,
        totalCents: 0,
        updatedAt: row.updatedAt,
      };
      carts.set(row.userId, cart);
    }
    const buyable = row.active && row.priceUsdCents !== null && inCatalogue.has(row.variantId);
    const lineTotalCents = buyable ? row.priceUsdCents! * row.quantity : null;
    cart.lines.push({ productName: product.name, label: row.label, quantity: row.quantity, lineTotalCents });
    cart.units += row.quantity;
    cart.totalCents += lineTotalCents ?? 0;
    if (row.updatedAt > cart.updatedAt) cart.updatedAt = row.updatedAt;
  }
  return [...carts.values()].sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
}

export async function countOpenCarts(): Promise<number> {
  const [row] = await getDb().select({ n: sql<number>`count(distinct ${cartItems.userId})::int` }).from(cartItems);
  return row?.n ?? 0;
}

export interface Overview {
  newOrders: number;
  /** Confirmed and waiting for the buyer's payment. */
  awaitingPayment: number;
  toShip: number;
  openCarts: number;
  customers: number;
  customersLast30Days: number;
  salesCents: number;
  salesLast30DaysCents: number;
  ordersSold: number;
  /** Sizes on sale without a price: shown as "Price on request", cannot be bought. */
  unpricedSizes: number;
  pricedSizes: number;
  topProducts: { productName: string; label: string; units: number; revenueCents: number }[];
}

export async function getOverview(): Promise<Overview> {
  const db = getDb();
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const orderTotal = sql<string>`coalesce(sum(${orders.subtotalCents} + coalesce(${orders.shippingCents}, 0)), 0)`;
  const inCatalogue = await getCatalogueVariantIds();

  const [byStatus, [sales], [recentSales], [customerCount], [recentCustomers], openCarts, variants, top] =
    await Promise.all([
      db.select({ status: orders.status, n: count() }).from(orders).groupBy(orders.status),
      db
        .select({ total: orderTotal, n: count() })
        .from(orders)
        .innerJoin(users, eq(users.id, orders.userId))
        .where(realSale),
      db
        .select({ total: orderTotal })
        .from(orders)
        .innerJoin(users, eq(users.id, orders.userId))
        .where(and(realSale, gte(orders.createdAt, since))),
      db.select({ n: count() }).from(users).where(realCustomer),
      db
        .select({ n: count() })
        .from(users)
        .where(and(realCustomer, gte(users.createdAt, since))),
      countOpenCarts(),
      db
        .select({ id: productVariants.id, priceUsdCents: productVariants.priceUsdCents })
        .from(productVariants)
        .where(eq(productVariants.active, true)),
      db
        .select({
          productName: orderItems.productName,
          label: orderItems.label,
          units: sum(orderItems.quantity),
          revenueCents: sum(orderItems.lineTotalCents),
        })
        .from(orderItems)
        .innerJoin(orders, eq(orders.id, orderItems.orderId))
        .innerJoin(users, eq(users.id, orders.userId))
        .where(realSale)
        .groupBy(orderItems.productName, orderItems.label)
        .orderBy(desc(sum(orderItems.quantity)))
        .limit(5),
    ]);

  const n = (status: string) => byStatus.find((r) => r.status === status)?.n ?? 0;
  const onShelf = variants.filter((v) => inCatalogue.has(v.id));
  return {
    newOrders: n("pending"),
    awaitingPayment: n("confirmed"),
    toShip: n("paid"),
    openCarts,
    customers: customerCount?.n ?? 0,
    customersLast30Days: recentCustomers?.n ?? 0,
    salesCents: Number(sales?.total ?? 0),
    salesLast30DaysCents: Number(recentSales?.total ?? 0),
    ordersSold: sales?.n ?? 0,
    unpricedSizes: onShelf.filter((v) => v.priceUsdCents === null).length,
    pricedSizes: onShelf.filter((v) => v.priceUsdCents !== null).length,
    topProducts: top.map((r) => ({
      productName: r.productName,
      label: r.label,
      units: Number(r.units ?? 0),
      revenueCents: Number(r.revenueCents ?? 0),
    })),
  };
}

/** Every account, newest first, with what it has ordered. */
export async function getCustomers() {
  const db = getDb();
  const [accounts, orderStats] = await Promise.all([
    db
      .select({
        userId: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        test: users.test,
        registeredAt: users.createdAt,
        clinicName: dentistProfiles.clinicName,
        country: dentistProfiles.country,
        phone: dentistProfiles.phone,
        licenseNumber: dentistProfiles.licenseNumber,
      })
      .from(users)
      .leftJoin(dentistProfiles, eq(dentistProfiles.userId, users.id))
      .orderBy(desc(users.createdAt)),
    db
      .select({
        userId: orders.userId,
        orders: count(),
        spentCents: sql<string>`coalesce(sum(${orders.subtotalCents} + coalesce(${orders.shippingCents}, 0)) filter (where ${orders.status} in ('paid', 'shipped', 'delivered')), 0)`,
        lastOrderAt: max(orders.createdAt),
      })
      .from(orders)
      .where(ne(orders.status, "cancelled"))
      .groupBy(orders.userId),
  ]);
  const stats = new Map(orderStats.map((s) => [s.userId, s]));
  return accounts.map((a) => {
    const s = stats.get(a.userId);
    return {
      ...a,
      orders: s?.orders ?? 0,
      spentCents: Number(s?.spentCents ?? 0),
      lastOrderAt: s?.lastOrderAt ?? null,
    };
  });
}

/** Accounts that registered but never saved clinic details — they cannot order yet. */
export async function countAccountsWithoutDetails(): Promise<number> {
  const [row] = await getDb()
    .select({ n: count() })
    .from(users)
    .leftJoin(dentistProfiles, eq(dentistProfiles.userId, users.id))
    .where(and(isNull(dentistProfiles.userId), realCustomer));
  return row?.n ?? 0;
}
