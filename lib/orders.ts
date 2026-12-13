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
  address: ShippingAddress,
  options: { dealer?: boolean; minimumCents?: number } = {}
): Promise<{ id: string; number: number } | "empty" | "below-minimum"> {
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
        outOfStock: productVariants.outOfStock,
      })
      .from(cartItems)
      .innerJoin(productVariants, eq(productVariants.id, cartItems.variantId))
      .where(eq(cartItems.userId, userId))
      .orderBy(asc(cartItems.createdAt));

    const lines = rows.flatMap((row) => {
      const product = products.find((p) => p.slug === row.productSlug);
      if (
        !product ||
        !row.active ||
        row.priceUsdCents === null ||
        row.outOfStock ||
        !inCatalogue.has(row.variantId)
      ) {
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
    if (lines.length === 0) return "empty";
    const subtotalCents = lines.reduce((sum, l) => sum + l.lineTotalCents, 0);
    // Checked here, on what is really ordered: the cart page may be stale.
    if (subtotalCents < (options.minimumCents ?? 0)) return "below-minimum";

    const id = randomUUID();
    const [order] = await tx
      .insert(orders)
      .values({
        id,
        userId,
        subtotalCents,
        dealer: options.dealer === true,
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

/** One line of an order, as the lists show it. */
export interface OrderLineSummary {
  productSlug: string;
  productName: string;
  label: string;
  quantity: number;
  outOfStock: boolean;
}

/** What was ordered, for many orders at once, keyed by order id. */
async function getLinesByOrder(orderIds: string[]): Promise<Map<string, OrderLineSummary[]>> {
  const byOrder = new Map<string, OrderLineSummary[]>();
  if (orderIds.length === 0) return byOrder;
  const rows = await getDb()
    .select({
      orderId: orderItems.orderId,
      productSlug: orderItems.productSlug,
      productName: orderItems.productName,
      label: orderItems.label,
      quantity: orderItems.quantity,
      outOfStock: orderItems.outOfStock,
    })
    .from(orderItems)
    .where(inArray(orderItems.orderId, orderIds))
    .orderBy(asc(orderItems.productName), asc(orderItems.label));
  for (const { orderId, ...line } of rows) {
    const lines = byOrder.get(orderId);
    if (lines) lines.push(line);
    else byOrder.set(orderId, [line]);
  }
  return byOrder;
}

/** A buyer's orders, newest first, each with what was ordered and a photo per line. */
export async function getOrdersForUser(userId: string) {
  const rows = await getDb().select().from(orders).where(eq(orders.userId, userId)).orderBy(desc(orders.createdAt));
  const [lines, products] = await Promise.all([
    getLinesByOrder(rows.map((r) => r.id)),
    // Hidden products too: an order keeps its photo after the product leaves the shelf.
    getProducts("en", { includeHidden: true }),
  ]);
  const image = new Map(products.map((p) => [p.slug, p.image]));
  return rows.map((row) => ({
    ...row,
    lines: (lines.get(row.id) ?? []).map((line) => ({ ...line, image: image.get(line.productSlug) ?? null })),
  }));
}

/** One order with its lines. `userId` restricts it to its owner; omit it for admins. */
export async function getOrder(orderId: string, userId?: string) {
  const db = getDb();
  const [order] = await db
    .select()
    .from(orders)
    .where(userId ? and(eq(orders.id, orderId), eq(orders.userId, userId)) : eq(orders.id, orderId));
  if (!order) return null;
  const items = await db
    .select()
    .from(orderItems)
    .where(eq(orderItems.orderId, orderId))
    .orderBy(asc(orderItems.productName), asc(orderItems.label));
  return { order, items };
}

export interface OrderFilter {
  status?: OrderStatusValue;
  /** Order number ("MD-1004" or "1004"), clinic, recipient or email. */
  q?: string;
  /** 1-based page of the list. */
  page?: number;
}

/** Orders shown on one page of the admin list. */
export const ADMIN_ORDERS_PAGE_SIZE = 50;

/** One page of orders with who placed them and what they ordered, newest first — for the admin list. */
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

  const where = conditions.length ? and(...conditions) : undefined;
  const db = getDb();
  const [[{ total }], rows] = await Promise.all([
    db.select({ total: count() }).from(orders).innerJoin(users, eq(users.id, orders.userId)).where(where),
    db
      .select({
        id: orders.id,
        number: orders.number,
        status: orders.status,
        subtotalCents: orders.subtotalCents,
        shippingCents: orders.shippingCents,
        clinicName: orders.clinicName,
        recipientName: orders.recipientName,
        phone: orders.phone,
        country: orders.country,
        carrier: orders.carrier,
        trackingNumber: orders.trackingNumber,
        paidAt: orders.paidAt,
        paypalCaptureId: orders.paypalCaptureId,
        paypalCaptureStatus: orders.paypalCaptureStatus,
        shippedAt: orders.shippedAt,
        delayUntil: orders.delayUntil,
        dealer: orders.dealer,
        createdAt: orders.createdAt,
        email: users.email,
        /** Placed from one of the shop's own test accounts. */
        test: users.test,
      })
      .from(orders)
      .innerJoin(users, eq(users.id, orders.userId))
      .where(where)
      .orderBy(desc(orders.createdAt))
      .limit(ADMIN_ORDERS_PAGE_SIZE)
      .offset((Math.max(1, Math.floor(filter.page ?? 1)) - 1) * ADMIN_ORDERS_PAGE_SIZE),
  ]);
  const lines = await getLinesByOrder(rows.map((r) => r.id));
  return { total, rows: rows.map((row) => ({ ...row, lines: lines.get(row.id) ?? [] })) };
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
    .select({ name: users.name, email: users.email, test: users.test, licenseNumber: dentistProfiles.licenseNumber })
    .from(users)
    .leftJoin(dentistProfiles, eq(dentistProfiles.userId, users.id))
    .where(eq(users.id, userId));
  return row ?? null;
}
