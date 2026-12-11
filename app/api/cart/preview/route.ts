import { ACCOUNTS_ENABLED } from "@/lib/accounts";
import { isSameOrigin, json } from "@/lib/http";
import { parseCartItems, priceCartItems } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * Prices a cart kept in the visitor's browser: `{ items: [{ variantId, quantity }] }`.
 * Open to everyone — it returns nothing the product pages do not already show.
 */
export async function POST(request: Request) {
  if (!ACCOUNTS_ENABLED) return new Response(null, { status: 404 });
  if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);

  const body = (await request.json().catch(() => null)) as { items?: unknown } | null;
  const items = parseCartItems(body?.items);
  if (!items) return json({ error: "invalid" }, 400);

  return json(await priceCartItems(items));
}
