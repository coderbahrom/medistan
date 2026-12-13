"use server";

import { revalidatePath } from "next/cache";
import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { productVariants } from "@/db/schema";
import { requireAdmin } from "@/lib/admin";
import { dayFromNow } from "@/lib/order-shared";
import { parsePriceToCents } from "@/lib/variants";

export interface PriceRowValues {
  price: string;
  active: boolean;
  outOfStock: boolean;
  /** "YYYY-MM-DD", or "" when no date is given. */
  restockOn: string;
}

export type SavePricesState =
  | { status: "idle" }
  | { status: "saved"; at: number }
  | {
      status: "error";
      message: string;
      /** What was typed, so the form can show it again instead of resetting. */
      values: Record<string, PriceRowValues>;
    };

/** A real calendar day written as YYYY-MM-DD. */
function isDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/**
 * Saves the price, the on-sale switch and the stock of every size of one
 * product. The form names its inputs `price:<variantId>`, `active:<variantId>`,
 * `stock:<variantId>` (ticked = out of stock) and `restock:<variantId>`.
 * Nothing is written unless every row in the form is valid.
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

  const values: Record<string, PriceRowValues> = {};
  for (const id of ids) {
    values[id] = {
      price: String(formData.get(`price:${id}`) ?? ""),
      active: formData.get(`active:${id}`) === "on",
      outOfStock: formData.get(`stock:${id}`) === "on",
      restockOn: String(formData.get(`restock:${id}`) ?? "").trim(),
    };
  }

  const updates: {
    id: string;
    priceUsdCents: number | null;
    active: boolean;
    outOfStock: boolean;
    restockOn: string | null;
  }[] = [];
  const db = getDb();
  // A date that has already passed is only refused when it is being typed now:
  // an old one must not stand in the way of saving a price.
  const stored = new Map(
    (
      await db
        .select({ id: productVariants.id, restockOn: productVariants.restockOn })
        .from(productVariants)
        .where(and(inArray(productVariants.id, ids), eq(productVariants.productSlug, productSlug)))
    ).map((row) => [row.id, row.restockOn])
  );
  const today = dayFromNow();
  const farthest = dayFromNow(366);
  for (const id of ids) {
    const cents = parsePriceToCents(values[id].price);
    if (cents === undefined) {
      return {
        status: "error",
        message: "Prices must be numbers such as 45 or 45.50. Leave a price empty for “on request”.",
        values,
      };
    }
    // A date only means something while the size is out of stock.
    const restockOn = values[id].outOfStock && values[id].restockOn ? values[id].restockOn : null;
    if (restockOn !== null && !isDay(restockOn)) {
      return { status: "error", message: "One of the “expected back” dates is not valid.", values };
    }
    if (restockOn !== null && restockOn < today && restockOn !== stored.get(id)) {
      return { status: "error", message: "An “expected back” date is in the past.", values };
    }
    if (restockOn !== null && restockOn > farthest) {
      return {
        status: "error",
        message: "An “expected back” date is more than a year away. Check the year.",
        values,
      };
    }
    updates.push({
      id,
      priceUsdCents: cents,
      active: values[id].active,
      outOfStock: values[id].outOfStock,
      restockOn,
    });
  }

  await db.transaction(async (tx) => {
    for (const u of updates) {
      await tx
        .update(productVariants)
        .set({
          priceUsdCents: u.priceUsdCents,
          active: u.active,
          outOfStock: u.outOfStock,
          restockOn: u.restockOn,
        })
        // Scoped to the product so a forged id cannot touch another product.
        .where(and(eq(productVariants.id, u.id), eq(productVariants.productSlug, productSlug)));
    }
  });

  revalidatePath("/admin/prices");
  return { status: "saved", at: Date.now() };
}
