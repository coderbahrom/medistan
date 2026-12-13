import { ACCOUNTS_ENABLED } from "@/lib/accounts";
import { getProduct } from "@/lib/catalogue";
import { json } from "@/lib/http";
import { getMinimumOrderCents } from "@/lib/settings";
import { getBuyer, getVariantsForProduct } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * Sizes and prices of one product, for the product page's buy box. Prices are
 * public; `viewer` tells the buy box whether the cart lives in the account
 * ("ok") or, until the visitor signs in and adds clinic details, in the browser.
 */
export async function GET(request: Request) {
  if (!ACCOUNTS_ENABLED) return new Response(null, { status: 404 });

  const slug = new URL(request.url).searchParams.get("product") ?? "";
  if (!(await getProduct(slug))) return json({ error: "unknown-product" }, 404);

  const [buyer, variants, minimumOrderCents] = await Promise.all([
    getBuyer(),
    getVariantsForProduct(slug),
    getMinimumOrderCents(),
  ]);
  return json({ viewer: buyer.state, variants, minimumOrderCents });
}
