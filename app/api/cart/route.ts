import { ACCOUNTS_ENABLED } from "@/lib/accounts";
import { isSameOrigin, json } from "@/lib/http";
import {
  MAX_QUANTITY,
  getBuyer,
  getCart,
  getPurchasableVariant,
  putCartItem,
  removeCartItems,
} from "@/lib/store";

export const dynamic = "force-dynamic";

const off = () => new Response(null, { status: 404 });

/** The buyer's cart. Signed-out visitors and accounts without clinic details get an empty one. */
export async function GET() {
  if (!ACCOUNTS_ENABLED) return off();
  const buyer = await getBuyer();
  if (buyer.state !== "ok") return json({ state: buyer.state, lines: [], count: 0, totalCents: 0 });
  return json({ state: "ok", ...(await getCart(buyer.userId)) });
}

/** Add to, or set the quantity of, one line: `{ variantId, quantity, mode: "add" | "set" }`. */
export async function POST(request: Request) {
  if (!ACCOUNTS_ENABLED) return off();
  if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);

  const buyer = await getBuyer();
  if (buyer.state !== "ok") return json({ error: buyer.state }, buyer.state === "signed-out" ? 401 : 403);

  const body = (await request.json().catch(() => null)) as {
    variantId?: unknown;
    quantity?: unknown;
    mode?: unknown;
  } | null;
  const variantId = typeof body?.variantId === "string" ? body.variantId : "";
  const quantity = body?.quantity;
  const mode = body?.mode === "set" ? "set" : "add";
  if (
    !variantId ||
    typeof quantity !== "number" ||
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > MAX_QUANTITY
  ) {
    return json({ error: "invalid" }, 400);
  }

  // The price is never taken from the request — only the size and how many.
  if (!(await getPurchasableVariant(variantId))) return json({ error: "unavailable" }, 409);

  await putCartItem(buyer.userId, variantId, quantity, mode);
  return json({ state: "ok", ...(await getCart(buyer.userId)) });
}

/** Remove one line: `?variantId=…`. */
export async function DELETE(request: Request) {
  if (!ACCOUNTS_ENABLED) return off();
  if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);

  const buyer = await getBuyer();
  if (buyer.state !== "ok") return json({ error: buyer.state }, buyer.state === "signed-out" ? 401 : 403);

  const variantId = new URL(request.url).searchParams.get("variantId");
  if (!variantId) return json({ error: "invalid" }, 400);

  await removeCartItems(buyer.userId, [variantId]);
  return json({ state: "ok", ...(await getCart(buyer.userId)) });
}
