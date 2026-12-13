import "server-only";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { settings } from "@/db/schema";

const PAYMENT_INSTRUCTIONS = "payment_instructions";
const MINIMUM_ORDER = "minimum_order_usd_cents";
/** Used until an admin sets another: below this an order costs more to send than it earns. */
export const DEFAULT_MINIMUM_ORDER_CENTS = 500_00;
export const MINIMUM_ORDER_MAX_CENTS = 100_000_00;
export const PAYMENT_INSTRUCTIONS_MAX = 2000;

/** The stored value, or null when nobody has set one. */
async function find(key: string): Promise<string | null> {
  const [row] = await getDb().select({ value: settings.value }).from(settings).where(eq(settings.key, key));
  return row?.value ?? null;
}

async function read(key: string): Promise<string> {
  return (await find(key)) ?? "";
}

async function write(key: string, value: string): Promise<void> {
  const now = new Date();
  await getDb()
    .insert(settings)
    .values({ key, value, updatedAt: now })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: now } });
}

/**
 * How a buyer pays for a confirmed order — bank details or whatever Medistan
 * uses. Written by an admin, shown as written; empty until someone fills it in.
 */
export function getPaymentInstructions(): Promise<string> {
  return read(PAYMENT_INSTRUCTIONS);
}

export function setPaymentInstructions(text: string): Promise<void> {
  return write(PAYMENT_INSTRUCTIONS, text);
}

/**
 * The smallest order the shop takes, by the price of the goods without
 * shipping, in cents. 0 means there is no minimum.
 */
export async function getMinimumOrderCents(): Promise<number> {
  const stored = await find(MINIMUM_ORDER);
  if (stored === null) return DEFAULT_MINIMUM_ORDER_CENTS;
  const cents = Number(stored);
  return Number.isInteger(cents) && cents >= 0 && cents <= MINIMUM_ORDER_MAX_CENTS ? cents : DEFAULT_MINIMUM_ORDER_CENTS;
}

export function setMinimumOrderCents(cents: number): Promise<void> {
  return write(MINIMUM_ORDER, String(cents));
}
