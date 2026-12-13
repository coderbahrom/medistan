import { track } from "@/lib/analytics";
import { announceCartChanged } from "./cart-events";
import { addGuestLine } from "./guest-cart";

/**
 * Puts a size in the cart: the account's when `inAccount`, otherwise the one
 * kept in the visitor's browser. Throws when the account's cart could not be
 * updated for a reason other than not being signed in.
 */
export async function addToCart(
  line: { variantId: string; quantity: number; priceUsdCents: number },
  inAccount: boolean
): Promise<void> {
  const response = inAccount
    ? await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ variantId: line.variantId, quantity: line.quantity, mode: "add" }),
      })
    : null;
  if (response?.ok) {
    const cart = (await response.json()) as { count: number };
    announceCartChanged(cart.count);
  } else if (!response || response.status === 401 || response.status === 403) {
    // Signed out, the session ended since the page loaded, or the account has
    // no clinic details yet: the browser cart holds it until it can be moved.
    addGuestLine(line.variantId, line.quantity);
  } else {
    throw new Error("cart");
  }
  track("add_to_cart", {
    currency: "USD",
    value: (line.priceUsdCents * line.quantity) / 100,
    item_id: line.variantId,
    quantity: line.quantity,
  });
}
