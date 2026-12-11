import { ACCOUNTS_ENABLED } from "@/lib/accounts";
import { isSameOrigin, json } from "@/lib/http";
import { getBuyer, getCart, getPurchasableVariant, parseCartItems, putCartItem } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * Moves the cart a visitor filled before signing in into their account:
 * `{ items: [{ variantId, quantity }] }`. Quantities are added to what the
 * account already holds; sizes that can no longer be bought are dropped.
 */
export async function POST(request: Request) {
  if (!ACCOUNTS_ENABLED) return new Response(null, { status: 404 });
  if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);

  const buyer = await getBuyer();
  if (buyer.state !== "ok") return json({ error: buyer.state }, buyer.state === "signed-out" ? 401 : 403);

  const body = (await request.json().catch(() => null)) as { items?: unknown } | null;
  const items = parseCartItems(body?.items);
  if (!items) return json({ error: "invalid" }, 400);

  for (const item of items) {
    if (await getPurchasableVariant(item.variantId)) {
      await putCartItem(buyer.userId, item.variantId, item.quantity, "add");
    }
  }
  return json({ state: "ok", ...(await getCart(buyer.userId)) });
}
