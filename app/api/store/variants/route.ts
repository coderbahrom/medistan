import { getProductBySlug } from "@/data/products";
import { ACCOUNTS_ENABLED } from "@/lib/accounts";
import { json } from "@/lib/http";
import { getBuyer, getVariantsForProduct } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * Sizes and prices of one product, for the product page's buy box. The page
 * itself stays static; prices are fetched per visitor because only signed-in
 * buyers with clinic details may see them.
 */
export async function GET(request: Request) {
  if (!ACCOUNTS_ENABLED) return new Response(null, { status: 404 });

  const slug = new URL(request.url).searchParams.get("product") ?? "";
  if (!getProductBySlug(slug)) return json({ error: "unknown-product" }, 404);

  const buyer = await getBuyer();
  if (buyer.state !== "ok") return json({ state: buyer.state });

  return json({ state: "ok", variants: await getVariantsForProduct(slug) });
}
