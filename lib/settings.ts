import "server-only";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { settings } from "@/db/schema";

const PAYMENT_INSTRUCTIONS = "payment_instructions";
export const PAYMENT_INSTRUCTIONS_MAX = 2000;

async function read(key: string): Promise<string> {
  const [row] = await getDb().select({ value: settings.value }).from(settings).where(eq(settings.key, key));
  return row?.value ?? "";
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
