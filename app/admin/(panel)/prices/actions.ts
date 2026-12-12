"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { productVariants } from "@/db/schema";
import { requireAdmin } from "@/lib/admin";
import { parsePriceToCents } from "@/lib/variants";

export type SavePricesState =
  | { status: "idle" }
  | { status: "saved"; at: number }
  | {
      status: "error";
      message: string;
      /** What was typed, so the form can show it again instead of resetting. */
      values: Record<string, { price: string; active: boolean }>;
    };

/**
 * Saves the price and on-sale switch of every size of one product. The form
 * names its inputs `price:<variantId>` and `active:<variantId>`. Nothing is
 * written unless every price in the form is valid.
 */
export async function saveProductPrices(
  _previous: SavePricesState,
  formData: FormData
): Promise<SavePricesState> {
  await requireAdmin();

  const productSlug = String(formData.get("productSlug") ?? "");
  const ids = formData.getAll("variantId").map(String);
  if (!productSlug || ids.length === 0) {
    return { status: "error", message: "Nothing to save.", values: {} };
  }

  const values: Record<string, { price: string; active: boolean }> = {};
  for (const id of ids) {
    values[id] = {
      price: String(formData.get(`price:${id}`) ?? ""),
      active: formData.get(`active:${id}`) === "on",
    };
  }

  const updates: { id: string; priceUsdCents: number | null; active: boolean }[] = [];
  for (const id of ids) {
    const cents = parsePriceToCents(values[id].price);
    if (cents === undefined) {
      return {
        status: "error",
        message: "Prices must be numbers such as 45 or 45.50. Leave a price empty for “on request”.",
        values,
      };
    }
    updates.push({ id, priceUsdCents: cents, active: values[id].active });
  }

  const db = getDb();
  await db.transaction(async (tx) => {
    for (const u of updates) {
      await tx
        .update(productVariants)
        .set({ priceUsdCents: u.priceUsdCents, active: u.active })
        // Scoped to the product so a forged id cannot touch another product.
        .where(and(eq(productVariants.id, u.id), eq(productVariants.productSlug, productSlug)));
    }
  });

  revalidatePath("/admin/prices");
  return { status: "saved", at: Date.now() };
}
