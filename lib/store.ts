import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { cartItems, productVariants, users } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { getClinicProfile } from "@/lib/profile";
import { connection } from "next/server";
import { ACCOUNTS_ENABLED } from "@/lib/accounts";
import { getCatalogueVariantIds, getProducts } from "@/lib/catalogue";
import { dayHasPassed } from "@/lib/order-shared";

/**
 * Who is asking. Anyone may see prices and fill a cart; an order needs a
 * signed-in buyer who has saved their clinic details — which is where they
 * declare they are a professional.
 */
export type Buyer =
  | { state: "signed-out" }
  | { state: "no-profile"; userId: string }
  | { state: "ok"; userId: string };

export async function getBuyer(): Promise<Buyer> {
  const user = await getSessionUser();
  if (!user) return { state: "signed-out" };
  const profile = await getClinicProfile(user.id);
  return profile ? { state: "ok", userId: user.id } : { state: "no-profile", userId: user.id };
}

/** One of the shop's own accounts for trying things out; its orders are not real sales. */
export async function isTestAccount(userId: string): Promise<boolean> {
  const [row] = await getDb().select({ test: users.test }).from(users).where(eq(users.id, userId));
  return row?.test === true;
}

export const MAX_QUANTITY = 999;

/** A size can be bought when it is in the catalogue, on sale, priced, and in stock. */
export async function getPurchasableVariant(variantId: string) {
  if (!(await getCatalogueVariantIds()).has(variantId)) return null;
  const [variant] = await getDb()
    .select()
    .from(productVariants)
    .where(and(eq(productVariants.id, variantId), eq(productVariants.active, true)));
  return variant && variant.priceUsdCents !== null && !variant.outOfStock ? variant : null;
}

/**
 * What a buyer is told about a size's stock. The expected date is only passed
 * on while the size is out of stock and the day has not gone by: a date that
 * is behind us is worse than no date.
 */
function stockOf(row: { outOfStock: boolean; restockOn: string | null }) {
  const shown = row.outOfStock && row.restockOn !== null && !dayHasPassed(row.restockOn);
  return { outOfStock: row.outOfStock, restockOn: shown ? row.restockOn : null };
}

/** The on-sale sizes of one product, in catalogue order, with their prices. */
export async function getVariantsForProduct(productSlug: string): Promise<PricedSize[]> {
  const inCatalogue = await getCatalogueVariantIds();
  const rows = await getDb()
    .select({
      id: productVariants.id,
      label: productVariants.label,
      priceUsdCents: productVariants.priceUsdCents,
      outOfStock: productVariants.outOfStock,
      restockOn: productVariants.restockOn,
    })
    .from(productVariants)
    .where(and(eq(productVariants.productSlug, productSlug), eq(productVariants.active, true)))
    .orderBy(asc(productVariants.sortOrder));
  return rows.filter((r) => inCatalogue.has(r.id)).map((r) => ({ ...r, ...stockOf(r) }));
}

/** A size as a product card or the product page offers it. */
export interface PricedSize {
  id: string;
  label: string;
  /** null when the size has no price yet: it is shown, but cannot be bought. */
  priceUsdCents: number | null;
  /** Marked by an admin: shown with its price, but cannot be bought. */
  outOfStock: boolean;
  /** "YYYY-MM-DD" when the stock is expected back, if known and still ahead. */
  restockOn: string | null;
}

/**
 * The on-sale sizes of every product, by product slug, for the product cards.
 * Empty where the store is off, so the cards fall back to their plain form.
 */
export async function getSizesByProduct(): Promise<Record<string, PricedSize[]>> {
  if (!ACCOUNTS_ENABLED) return {};
  // Prices change without a deploy: never bake them into a prerendered page.
  await connection();
  const inCatalogue = await getCatalogueVariantIds();
  const rows = await getDb()
    .select({
      id: productVariants.id,
      productSlug: productVariants.productSlug,
      label: productVariants.label,
      priceUsdCents: productVariants.priceUsdCents,
      outOfStock: productVariants.outOfStock,
      restockOn: productVariants.restockOn,
    })
    .from(productVariants)
    .where(eq(productVariants.active, true))
    .orderBy(asc(productVariants.sortOrder));
  const bySlug: Record<string, PricedSize[]> = {};
  for (const { productSlug, ...size } of rows) {
    if (inCatalogue.has(size.id)) (bySlug[productSlug] ??= []).push({ ...size, ...stockOf(size) });
  }
  return bySlug;
}

export interface CartLine {
  variantId: string;
  productSlug: string;
  productName: string;
  image: string;
  label: string;
  quantity: number;
  /** null when the size has since lost its price, left the shelf or gone out of stock. */
  unitPriceCents: number | null;
  lineTotalCents: number | null;
  /** The reason it cannot be bought is stock: it is still sold, there is just none left. */
  outOfStock: boolean;
  restockOn: string | null;
}

export interface Cart {
  lines: CartLine[];
  /** Units across the lines that can still be bought. */
  count: number;
  totalCents: number;
}

export interface CartItemInput {
  variantId: string;
  quantity: number;
}

/**
 * Prices a list of sizes and quantities, in the order given. The same lines
 * come out whether the list is an account's cart or one kept in a visitor's
 * browser, and the prices are always the database's, never the caller's.
 */
export async function priceCartItems(items: CartItemInput[]): Promise<Cart> {
  // A hidden product still names its line in the cart; it just cannot be bought.
  const [inCatalogue, products] = await Promise.all([
    getCatalogueVariantIds(),
    getProducts("en", { includeHidden: true }),
  ]);
  const ids = [...new Set(items.map((i) => i.variantId))];
  const rows = ids.length
    ? await getDb()
        .select({
          id: productVariants.id,
          productSlug: productVariants.productSlug,
          label: productVariants.label,
          priceUsdCents: productVariants.priceUsdCents,
          active: productVariants.active,
          outOfStock: productVariants.outOfStock,
          restockOn: productVariants.restockOn,
        })
        .from(productVariants)
        .where(inArray(productVariants.id, ids))
    : [];
  const byId = new Map(rows.map((r) => [r.id, r]));

  const lines: CartLine[] = [];
  for (const item of items) {
    const row = byId.get(item.variantId);
    const product = row && products.find((p) => p.slug === row.productSlug);
    if (!row || !product) continue;
    const sold = row.active && row.priceUsdCents !== null && inCatalogue.has(row.id);
    const unit = sold && !row.outOfStock ? row.priceUsdCents : null;
    lines.push({
      variantId: row.id,
      productSlug: row.productSlug,
      productName: product.name,
      image: product.image,
      label: row.label,
      quantity: item.quantity,
      unitPriceCents: unit,
      lineTotalCents: unit === null ? null : unit * item.quantity,
      // "Out of stock" is only said of a size that could otherwise be bought.
      ...(sold ? stockOf(row) : { outOfStock: false, restockOn: null }),
    });
  }

  const buyable = lines.filter((l) => l.lineTotalCents !== null);
  return {
    lines,
    count: buyable.reduce((n, l) => n + l.quantity, 0),
    totalCents: buyable.reduce((n, l) => n + (l.lineTotalCents ?? 0), 0),
  };
}

export async function getCart(userId: string): Promise<Cart> {
  const items = await getDb()
    .select({ variantId: cartItems.variantId, quantity: cartItems.quantity })
    .from(cartItems)
    .where(eq(cartItems.userId, userId))
    .orderBy(asc(cartItems.createdAt));
  return priceCartItems(items);
}

/** Reads `[{ variantId, quantity }]` from a request body; null when it is not a sane cart. */
export function parseCartItems(value: unknown, maxLines = 60): CartItemInput[] | null {
  if (!Array.isArray(value) || value.length > maxLines) return null;
  const merged = new Map<string, number>();
  for (const entry of value) {
    const variantId = (entry as { variantId?: unknown } | null)?.variantId;
    const quantity = (entry as { quantity?: unknown } | null)?.quantity;
    if (
      typeof variantId !== "string" ||
      !variantId ||
      variantId.length > 120 ||
      typeof quantity !== "number" ||
      !Number.isInteger(quantity) ||
      quantity < 1
    ) {
      return null;
    }
    merged.set(variantId, Math.min(MAX_QUANTITY, (merged.get(variantId) ?? 0) + quantity));
  }
  return [...merged].map(([variantId, quantity]) => ({ variantId, quantity }));
}

/** Sets a line to `quantity`, or adds `quantity` to it when `mode` is "add". */
export async function putCartItem(
  userId: string,
  variantId: string,
  quantity: number,
  mode: "add" | "set"
): Promise<void> {
  const db = getDb();
  if (mode === "add") {
    const [existing] = await db
      .select({ quantity: cartItems.quantity })
      .from(cartItems)
      .where(and(eq(cartItems.userId, userId), eq(cartItems.variantId, variantId)));
    quantity = Math.min(MAX_QUANTITY, (existing?.quantity ?? 0) + quantity);
  }
  await db
    .insert(cartItems)
    .values({ userId, variantId, quantity })
    .onConflictDoUpdate({ target: [cartItems.userId, cartItems.variantId], set: { quantity } });
}

export async function removeCartItems(userId: string, variantIds: string[]): Promise<void> {
  if (variantIds.length === 0) return;
  await getDb()
    .delete(cartItems)
    .where(and(eq(cartItems.userId, userId), inArray(cartItems.variantId, variantIds)));
}
