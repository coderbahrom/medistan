"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { orderItems, orders } from "@/db/schema";
import { requireAdmin } from "@/lib/admin";
import { notifyOrderDelay, notifyOrderStatus } from "@/lib/order-emails";
import { DELAY_PRESETS, canBeDelayed, dayFromNow, isCarrier, isOrderStatus } from "@/lib/order-shared";
import { paypalEnabled } from "@/lib/paypal";
import { settlePaypalPayment } from "@/lib/paypal-payments";
import { parsePriceToCents } from "@/lib/variants";

export type UpdateOrderState =
  | { status: "idle" }
  | { status: "saved"; at: number }
  | {
      status: "error";
      message: string;
      /** What was typed, so the form can show it again instead of resetting. */
      values: { status: string; shipping: string; carrier: string; trackingNumber: string };
    };

/** Sets an order's status, shipping cost, courier and tracking number. */
export async function updateOrder(
  _previous: UpdateOrderState,
  formData: FormData
): Promise<UpdateOrderState> {
  await requireAdmin();

  const orderId = String(formData.get("orderId") ?? "");
  const status = String(formData.get("status") ?? "");
  const carrier = String(formData.get("carrier") ?? "");
  const trackingNumber = String(formData.get("trackingNumber") ?? "").trim().slice(0, 100);
  const shipping = String(formData.get("shipping") ?? "");
  const shippingCents = parsePriceToCents(shipping);

  const fail = (message: string): UpdateOrderState => ({
    status: "error",
    message,
    values: { status, shipping, carrier, trackingNumber },
  });

  if (!orderId || !isOrderStatus(status)) return fail("Choose a status.");
  if (carrier && !isCarrier(carrier)) return fail("Unknown courier.");
  if (shippingCents === undefined) {
    return fail("Shipping cost must be a number such as 35 or 35.50, or empty.");
  }
  if (trackingNumber && !carrier) return fail("Choose the courier for this tracking number.");
  // Confirming emails the buyer the amount to pay, so it has to be complete.
  if (status === "confirmed" && shippingCents === null) {
    return fail("Enter the shipping cost first (0 if shipping is free): the buyer is sent the total to pay.");
  }

  const db = getDb();
  const [current] = await db
    .select({
      status: orders.status,
      paidAt: orders.paidAt,
      shippedAt: orders.shippedAt,
      deliveredAt: orders.deliveredAt,
      delayUntil: orders.delayUntil,
    })
    .from(orders)
    .where(eq(orders.id, orderId));
  if (!current) return fail("Order not found.");
  // Confirming asks the buyer to pay. An order that is waiting for stock does
  // not ask for money: the stock comes first.
  if (status === "confirmed" && current.status !== "confirmed" && current.delayUntil !== null) {
    return fail(
      "This order is waiting for stock, so the buyer cannot be asked to pay yet. When the stock is in, press “Stock is in” below, then confirm."
    );
  }
  // Nor can it leave: what is not there cannot be shipped. Saying the stock is
  // in is a step of its own, so the buyer hears of it before the parcel does.
  if ((status === "shipped" || status === "delivered") && current.delayUntil !== null) {
    return fail(
      `This order is waiting for stock, so it cannot be marked ${status}. When the stock is in, press “Stock is in” below, then save this again.`
    );
  }

  // Goods leave only after the money has arrived. Marking the order paid is a
  // step of its own, whether PayPal did it or an admin who saw a bank transfer.
  const paid = current.status === "paid" || current.status === "shipped" || current.status === "delivered";
  if ((status === "shipped" || status === "delivered") && !paid) {
    return fail(
      current.status === "cancelled"
        ? `This order is cancelled, so it cannot be marked ${status}. If it is going ahead after all and has been paid, set the status to “Paid” and save first.`
        : `Only a paid order can be marked ${status}. When the payment has arrived, set the status to “Paid” and save, then mark it ${status}.`
    );
  }

  const now = new Date();
  // A cancelled order is no longer waiting for stock. (One that is waiting
  // cannot be shipped, so shipped and delivered find nothing to clear.)
  const waitIsOver = !canBeDelayed(status);
  await db.transaction(async (tx) => {
    await tx
      .update(orders)
      .set({
        status,
        shippingCents,
        carrier: carrier || null,
        trackingNumber: trackingNumber || null,
        // Stamped the first time the order reaches each stage, and kept after.
        paidAt: current.paidAt ?? (status === "paid" || status === "shipped" || status === "delivered" ? now : null),
        shippedAt: current.shippedAt ?? (status === "shipped" || status === "delivered" ? now : null),
        deliveredAt: current.deliveredAt ?? (status === "delivered" ? now : null),
        ...(waitIsOver ? { delayUntil: null, delayNote: null, delayNotifiedAt: null } : {}),
      })
      .where(eq(orders.id, orderId));
    if (waitIsOver) await tx.update(orderItems).set({ outOfStock: false }).where(eq(orderItems.orderId, orderId));
  });

  // The buyer hears about a change of status, not about every edit.
  if (status !== current.status) after(() => notifyOrderStatus(orderId));

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
  return { status: "saved", at: Date.now() };
}

/** Asks PayPal where a held payment stands, and marks the order paid if it has completed. */
export async function checkPaypalPayment(formData: FormData): Promise<void> {
  await requireAdmin();
  const orderId = String(formData.get("orderId") ?? "");
  if (!orderId || !paypalEnabled()) return;
  await settlePaypalPayment(orderId);
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
}

export type DelayState =
  | { status: "idle" }
  | { status: "saved"; at: number; emailed: boolean }
  | {
      status: "error";
      message: string;
      /** What was filled in, so the form can show it again instead of resetting. */
      values: { itemIds: string[]; days: string; date: string; note: string };
    };

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Marks an order as waiting for stock: which lines are missing and the day
 * they are expected. The buyer is emailed and sees it on the order; the
 * order keeps its status. Saving again with a new date tells the buyer again.
 */
export async function setOrderDelay(_previous: DelayState, formData: FormData): Promise<DelayState> {
  await requireAdmin();

  const orderId = String(formData.get("orderId") ?? "");
  const chosen = new Set(formData.getAll("itemId").map(String));
  const exact = String(formData.get("date") ?? "").trim();
  const days = Number(formData.get("days") ?? "");
  const note = String(formData.get("note") ?? "").trim().slice(0, 600) || null;

  const fail = (message: string): DelayState => ({
    status: "error",
    message,
    values: { itemIds: [...chosen], days: String(formData.get("days") ?? ""), date: exact, note: note ?? "" },
  });

  // An exact date wins over "in two weeks".
  let until: string;
  if (exact) {
    if (!DAY.test(exact) || Number.isNaN(Date.parse(`${exact}T00:00:00Z`))) return fail("That date is not valid.");
    until = exact;
  } else if (DELAY_PRESETS.some((p) => p.days === days)) {
    until = dayFromNow(days);
  } else {
    return fail("Choose when the stock is expected.");
  }
  if (until <= dayFromNow()) return fail("The expected date has to be in the future.");
  if (until > dayFromNow(366)) return fail("The expected date is more than a year away. Check the year.");

  const db = getDb();
  const [order] = await db
    .select({ status: orders.status, delayUntil: orders.delayUntil, delayNote: orders.delayNote })
    .from(orders)
    .where(eq(orders.id, orderId));
  if (!order) return fail("Order not found.");
  if (!canBeDelayed(order.status)) return fail("This order has shipped or is closed, so it cannot wait for stock.");

  const items = await db
    .select({ id: orderItems.id, outOfStock: orderItems.outOfStock })
    .from(orderItems)
    .where(eq(orderItems.orderId, orderId));
  const missing = items.filter((item) => chosen.has(item.id));
  if (missing.length === 0) return fail("Tick the items that are out of stock.");

  // Saving the same thing twice is not news for the buyer.
  const unchanged =
    order.delayUntil === until && order.delayNote === note && items.every((item) => item.outOfStock === chosen.has(item.id));
  if (unchanged) return { status: "saved", at: Date.now(), emailed: false };

  await db.transaction(async (tx) => {
    await tx.update(orders).set({ delayUntil: until, delayNote: note, delayNotifiedAt: new Date() }).where(eq(orders.id, orderId));
    for (const item of items) {
      if (item.outOfStock !== chosen.has(item.id)) {
        await tx.update(orderItems).set({ outOfStock: chosen.has(item.id) }).where(eq(orderItems.id, item.id));
      }
    }
  });

  after(() => notifyOrderDelay(orderId, order.delayUntil ? "updated" : "delayed"));
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
  return { status: "saved", at: Date.now(), emailed: true };
}

/** The stock is in: removes the notice, and tells the buyer unless asked not to. */
export async function clearOrderDelay(formData: FormData): Promise<void> {
  await requireAdmin();
  const orderId = String(formData.get("orderId") ?? "");
  const tell = formData.get("tell") === "on";

  const db = getDb();
  const [order] = await db.select({ delayUntil: orders.delayUntil }).from(orders).where(eq(orders.id, orderId));
  if (!order?.delayUntil) return;

  await db.transaction(async (tx) => {
    await tx.update(orders).set({ delayUntil: null, delayNote: null, delayNotifiedAt: null }).where(eq(orders.id, orderId));
    await tx.update(orderItems).set({ outOfStock: false }).where(eq(orderItems.orderId, orderId));
  });

  if (tell) after(() => notifyOrderDelay(orderId, "resolved"));
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
}

export type PricesState =
  | { status: "idle" }
  | { status: "saved"; at: number; changed: boolean }
  /** `values` is what was typed, by line id, so the form can show it again. */
  | { status: "error"; message: string; values: Record<string, string> };

/**
 * Sets the agreed unit price of each line of an order, for a dealer or anyone
 * else a price was agreed with. The form names its inputs `price:<itemId>`.
 * Only a new order can be repriced: once it is confirmed the buyer has been
 * sent a total, and a payment may have been started for it.
 */
export async function setOrderPrices(_previous: PricesState, formData: FormData): Promise<PricesState> {
  await requireAdmin();

  const orderId = String(formData.get("orderId") ?? "");
  const db = getDb();
  const [order] = await db.select({ status: orders.status }).from(orders).where(eq(orders.id, orderId));
  const items = order
    ? await db
        .select({
          id: orderItems.id,
          quantity: orderItems.quantity,
          unitPriceCents: orderItems.unitPriceCents,
          listUnitPriceCents: orderItems.listUnitPriceCents,
        })
        .from(orderItems)
        .where(eq(orderItems.orderId, orderId))
    : [];

  const values: Record<string, string> = {};
  for (const item of items) values[item.id] = String(formData.get(`price:${item.id}`) ?? "").trim();
  const fail = (message: string): PricesState => ({ status: "error", message, values });

  if (!order) return fail("Order not found.");
  if (order.status !== "pending") {
    return fail("Prices can only be changed while the order is new. Set the status back to “New”, save, then change them.");
  }

  const lines: { id: string; unit: number; total: number; list: number | null; changed: boolean }[] = [];
  for (const item of items) {
    const cents = parsePriceToCents(values[item.id]);
    if (cents === undefined || cents === null) {
      return fail("Every line needs a price, such as 28 or 28.50.");
    }
    // What the shop asked when the order was placed: kept while the line differs from it.
    const list = item.listUnitPriceCents ?? item.unitPriceCents;
    if (cents > list * 10) return fail("One of the prices is more than ten times the shop price. Check it.");
    lines.push({
      id: item.id,
      unit: cents,
      total: cents * item.quantity,
      list: cents === list ? null : list,
      changed: cents !== item.unitPriceCents,
    });
  }
  const subtotal = lines.reduce((sum, line) => sum + line.total, 0);
  if (subtotal <= 0) return fail("The order cannot come to nothing. Cancel it instead.");

  const changed = lines.some((line) => line.changed);
  if (changed) {
    const saved = await db.transaction(async (tx) => {
      // First, and guarded: the order may have been confirmed in the meantime.
      const updated = await tx
        .update(orders)
        .set({ subtotalCents: subtotal })
        .where(and(eq(orders.id, orderId), eq(orders.status, "pending")))
        .returning({ id: orders.id });
      if (updated.length === 0) return false;
      for (const line of lines) {
        await tx
          .update(orderItems)
          .set({ unitPriceCents: line.unit, lineTotalCents: line.total, listUnitPriceCents: line.list })
          .where(and(eq(orderItems.id, line.id), eq(orderItems.orderId, orderId)));
      }
      return true;
    });
    if (!saved) return fail("The order was changed in the meantime. Reload the page and try again.");
  }

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
  return { status: "saved", at: Date.now(), changed };
}
