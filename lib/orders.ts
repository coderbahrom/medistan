import "server-only";
import { randomUUID } from "node:crypto";
import { and, asc, count, desc, eq, ilike, inArray, or, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import { cartItems, dentistProfiles, orderItems, orders, productVariants, users } from "@/db/schema";
import type { OrderStatusValue } from "@/lib/order-shared";
import { getCatalogueVariantIds, getProducts } from "@/lib/catalogue";

export interface ShippingAddress {
  /** Language the buyer ordered in. */
  locale: string;
  recipientName: string;
  clinicName: string;
  phone: string;
  country: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  region: string | null;
  postalCode: string;
  note: string | null;
}

/**
 * Turns the buyer's cart into an order, in one transaction.
 *
 * Prices are read from the database here, at the moment of ordering — never
 * from the cart rows or the request. Lines that can no longer be bought are
 * left in the cart and out of the order. Returns null when nothing in the
 * cart can be ordered.
 */
export async function createOrderFromCart(
  userId: string,
  address: ShippingAddress
): Promise<{ id: string; number: number } | null> {
  const [inCatalogue, products] = await Promise.all([getCatalogueVariantIds(), getProducts("en")]);

  return getDb().transaction(async (tx) => {
    const rows = await tx
      .select({
        variantId: cartItems.variantId,
        quantity: cartItems.quantity,
        productSlug: productVariants.productSlug,
        label: productVariants.label,
        sku: productVariants.sku,
        priceUsdCents: productVariants.priceUsdCents,
        active: productVariants.active,
      })
      .from(cartItems)
      .innerJoin(productVariants, eq(productVariants.id, cartItems.variantId))
      .where(eq(cartItems.userId, userId))
      .orderBy(asc(cartItems.createdAt));

    const lines = rows.flatMap((row) => {
      const product = products.find((p) => p.slug === row.productSlug);
      if (!product || !row.active || row.priceUsdCents === null || !inCatalogue.has(row.variantId)) {
        return [];
      }
      return [
        {
          variantId: row.variantId,
          productSlug: row.productSlug,
          productName: product.name,
          label: row.label,
          sku: row.sku,
          unitPriceCents: row.priceUsdCents,
          quantity: row.quantity,
          lineTotalCents: row.priceUsdCents * row.quantity,
        },
      ];
    });
    if (lines.length === 0) return null;

    const id = randomUUID();
    const [order] = await tx
      .insert(orders)
      .values({
        id,
        userId,
        subtotalCents: lines.reduce((sum, l) => sum + l.lineTotalCents, 0),
        ...address,
      })
      .returning({ id: orders.id, number: orders.number });

    await tx.insert(orderItems).values(lines.map((l) => ({ id: randomUUID(), orderId: id, ...l })));

    // Only what was ordered leaves the cart.
    await tx
      .delete(cartItems)
      .where(and(eq(cartItems.userId, userId), inArray(cartItems.variantId, lines.map((l) => l.variantId))));

    return order;
  });
}

export async function getOrdersForUser(userId: string) {
  return getDb().select().from(orders).where(eq(orders.userId, userId)).orderBy(desc(orders.createdAt));
}

/** One order with its lines. `userId` restricts it to its owner; omit it for admins. */
export async function getOrder(orderId: string, userId?: string) {
  const db = getDb();
  const [order] = await db
    .select()
    .from(orders)
    .where(userId ? and(eq(orders.id, orderId), eq(orders.userId, userId)) : eq(orders.id, orderId));
  if (!order) return null;
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, orderId));
  return { order, items };
}

export interface OrderFilter {
  status?: OrderStatusValue;
  /** Order number ("MD-1004" or "1004"), clinic, recipient or email. */
  q?: string;
}

/** Orders with who placed them, newest first — for the admin list. */
export async function getAllOrders(filter: OrderFilter = {}) {
  const conditions: SQL[] = [];
  if (filter.status) conditions.push(eq(orders.status, filter.status));

  const q = filter.q?.trim().slice(0, 80);
  if (q) {
    // The search text is matched literally: % and _ are not wildcards here.
    const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
    const number = /^(?:md-?)?(\d{1,9})$/i.exec(q)?.[1];
    const matches = [
      ilike(orders.clinicName, like),
      ilike(orders.recipientName, like),
      ilike(users.email, like),
      number ? eq(orders.number, Number(number)) : undefined,
    ].filter((c): c is SQL => c !== undefined);
    const any = or(...matches);
    if (any) conditions.push(any);
  }

  return getDb()
    .select({
      id: orders.id,
      number: orders.number,
      status: orders.status,
      subtotalCents: orders.subtotalCents,
      shippingCents: orders.shippingCents,
      clinicName: orders.clinicName,
      country: orders.country,
      trackingNumber: orders.trackingNumber,
      createdAt: orders.createdAt,
      email: users.email,
    })
    .from(orders)
    .innerJoin(users, eq(users.id, orders.userId))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(orders.createdAt));
}

/** How many orders are in each status. */
export async function countOrdersByStatus(): Promise<Record<OrderStatusValue, number>> {
  const rows = await getDb().select({ status: orders.status, n: count() }).from(orders).groupBy(orders.status);
  const counts: Record<OrderStatusValue, number> = { pending: 0, confirmed: 0, paid: 0, shipped: 0, delivered: 0, cancelled: 0 };
  for (const row of rows) counts[row.status] = row.n;
  return counts;
}

export async function countPendingOrders(): Promise<number> {
  const [row] = await getDb().select({ n: count() }).from(orders).where(eq(orders.status, "pending"));
  return row?.n ?? 0;
}

/** Contact details of the account behind an order, for the admin page. */
export async function getOrderCustomer(userId: string) {
  const [row] = await getDb()
    .select({ name: users.name, email: users.email, licenseNumber: dentistProfiles.licenseNumber })
    .from(users)
    .leftJoin(dentistProfiles, eq(dentistProfiles.userId, users.id))
    .where(eq(users.id, userId));
  return row ?? null;
}
