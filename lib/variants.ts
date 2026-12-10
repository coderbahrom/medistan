import { products, type Product } from "@/data/products";

/** "15 × 20 mm" → "15x20mm", "0.3cc" → "0.3cc" */
function labelKey(label: string): string {
  return label.toLowerCase().replace(/×/g, "x").replace(/\s+/g, "");
}

/** Primary key of a product size in `product_variants`. */
export function variantId(productSlug: string, label: string): string {
  return `${productSlug}:${labelKey(label)}`;
}

/** The sizes a product is sold in, as listed in the catalogue. */
export function sizesOf(product: Product): string[] {
  return product.volumes ?? product.dimensions ?? [];
}

/** Every variant id the catalogue currently defines. */
export function catalogueVariantIds(): string[] {
  return products.flatMap((p) => sizesOf(p).map((label) => variantId(p.slug, label)));
}

// ---------------------------------------------------------------------------
// Money. Prices are stored as integer US cents; these are the only places
// that convert to and from what a person types or reads.
// ---------------------------------------------------------------------------

export const MAX_PRICE_CENTS = 10_000_000; // $100,000 — a typo guard, not a business rule

/**
 * "12", "12.5", "12.50" → cents. An empty string means "no price" (null).
 * Returns undefined for anything else, including negatives and a third decimal.
 */
export function parsePriceToCents(input: string): number | null | undefined {
  const value = input.trim();
  if (value === "") return null;
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(value)) return undefined;
  const [whole, fraction = ""] = value.split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return cents <= MAX_PRICE_CENTS ? cents : undefined;
}

/** 1250 → "12.50" — for an input's value. */
export function centsToInput(cents: number | null): string {
  return cents === null ? "" : (cents / 100).toFixed(2);
}

/** 1250 → "$12.50" */
export function formatUsd(cents: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}
