import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { cartItems, productVariants } from "@/db/schema";
import { getProductBySlug } from "@/data/products";
import { getSessionUser } from "@/lib/auth";
import { getClinicProfile } from "@/lib/profile";
import { catalogueVariantIds } from "@/lib/variants";

/**
 * Who is asking. Prices and the cart are for signed-in buyers who have saved
 * their clinic details — which is where they declare they are a professional.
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

export const MAX_QUANTITY = 999;

/** A size can be bought when it is in the catalogue, on sale, and priced. */
export async function getPurchasableVariant(variantId: string) {
  if (!catalogueVariantIds().includes(variantId)) return null;
  const [variant] = await getDb()
    .select()
    .from(productVariants)
    .where(and(eq(productVariants.id, variantId), eq(productVariants.active, true)));
  return variant && variant.priceUsdCents !== null ? variant : null;
}

/** The on-sale sizes of one product, in catalogue order, with their prices. */
export async function getVariantsForProduct(productSlug: string) {
  const inCatalogue = catalogueVariantIds();
  const rows = await getDb()
    .select({
      id: productVariants.id,
      label: productVariants.label,
      priceUsdCents: productVariants.priceUsdCents,
    })
    .from(productVariants)
    .where(and(eq(productVariants.productSlug, productSlug), eq(productVariants.active, true)))
    .orderBy(asc(productVariants.sortOrder));
  return rows.filter((r) => inCatalogue.includes(r.id));
}

export interface CartLine {
  variantId: string;
  productSlug: string;
  productName: string;
  image: string;
  label: string;
  quantity: number;
  /** null when the size has since lost its price or left the shelf. */
  unitPriceCents: number | null;
  lineTotalCents: number | null;
}

export interface Cart {
  lines: CartLine[];
  /** Units across the lines that can still be bought. */
  count: number;
  totalCents: number;
}

export async function getCart(userId: string): Promise<Cart> {
  const inCatalogue = catalogueVariantIds();
  const rows = await getDb()
    .select({
      variantId: cartItems.variantId,
      quantity: cartItems.quantity,
      productSlug: productVariants.productSlug,
      label: productVariants.label,
      priceUsdCents: productVariants.priceUsdCents,
      active: productVariants.active,
    })
    .from(cartItems)
    .innerJoin(productVariants, eq(productVariants.id, cartItems.variantId))
    .where(eq(cartItems.userId, userId))
    .orderBy(asc(cartItems.createdAt));

  const lines: CartLine[] = [];
  for (const row of rows) {
    const product = getProductBySlug(row.productSlug);
    if (!product) continue;
    const available = row.active && row.priceUsdCents !== null && inCatalogue.includes(row.variantId);
    const unit = available ? row.priceUsdCents : null;
    lines.push({
      variantId: row.variantId,
      productSlug: row.productSlug,
      productName: product.name,
      image: product.image,
      label: row.label,
      quantity: row.quantity,
      unitPriceCents: unit,
      lineTotalCents: unit === null ? null : unit * row.quantity,
    });
  }

  const buyable = lines.filter((l) => l.lineTotalCents !== null);
  return {
    lines,
    count: buyable.reduce((n, l) => n + l.quantity, 0),
    totalCents: buyable.reduce((n, l) => n + (l.lineTotalCents ?? 0), 0),
  };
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
