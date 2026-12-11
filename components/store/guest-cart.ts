// The cart of a visitor who has not signed in yet lives in their browser.
// Once they sign in and have clinic details it is moved into their account.
import type { CartData } from "./cart-view";

const KEY = "medistan:cart";
const INTENT = "medistan:checkout-intent";
const EVENT = "medistan:guest-cart";
const MAX_QUANTITY = 999;

export interface GuestLine {
  variantId: string;
  quantity: number;
}

export function readGuestCart(): GuestLine[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (l): l is GuestLine =>
        typeof l?.variantId === "string" && Number.isInteger(l?.quantity) && l.quantity > 0
    );
  } catch {
    return [];
  }
}

function write(lines: GuestLine[]): void {
  try {
    if (lines.length === 0) window.localStorage.removeItem(KEY);
    else window.localStorage.setItem(KEY, JSON.stringify(lines));
  } catch {
    // Storage is blocked or full: the cart simply does not persist.
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Units in the browser cart — what the navbar shows a visitor. */
export function guestCount(): number {
  return readGuestCart().reduce((n, l) => n + l.quantity, 0);
}

export function subscribeGuestCart(listener: () => void): () => void {
  window.addEventListener(EVENT, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(EVENT, listener);
    window.removeEventListener("storage", listener);
  };
}

export function addGuestLine(variantId: string, quantity: number): void {
  const lines = readGuestCart();
  const line = lines.find((l) => l.variantId === variantId);
  if (line) line.quantity = Math.min(MAX_QUANTITY, line.quantity + quantity);
  else lines.push({ variantId, quantity: Math.min(MAX_QUANTITY, quantity) });
  write(lines);
}

export function setGuestLine(variantId: string, quantity: number): void {
  write(
    readGuestCart().map((l) =>
      l.variantId === variantId ? { ...l, quantity: Math.min(MAX_QUANTITY, Math.max(1, quantity)) } : l
    )
  );
}

export function removeGuestLine(variantId: string): void {
  write(readGuestCart().filter((l) => l.variantId !== variantId));
}

async function post(path: string, items: GuestLine[]): Promise<CartData | null> {
  try {
    const response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items }),
    });
    return response.ok ? ((await response.json()) as CartData) : null;
  } catch {
    return null;
  }
}

const EMPTY: CartData = { lines: [], count: 0, totalCents: 0 };

/** The browser cart with current names and prices; null when it could not be priced. */
export function previewGuestCart(): Promise<CartData | null> {
  const items = readGuestCart();
  return items.length === 0 ? Promise.resolve(EMPTY) : post("/api/cart/preview", items);
}

let merging: Promise<CartData | null> | null = null;

/**
 * Moves the browser cart into the signed-in buyer's account and returns the
 * account's cart. Resolves to null when there was nothing to move or the
 * account cannot hold a cart yet — the browser cart is then left as it was.
 * The navbar and the cart page may both call this; they share one request.
 */
export function mergeGuestCart(): Promise<CartData | null> {
  if (merging) return merging;
  const items = readGuestCart();
  if (items.length === 0) return Promise.resolve(null);
  merging = post("/api/cart/merge", items)
    .then((cart) => {
      if (cart) write([]);
      return cart;
    })
    .finally(() => {
      merging = null;
    });
  return merging;
}

// "Proceed to checkout" as a visitor: remember it, so that signing in or
// registering leads back to the cart instead of stopping at the account page.
export function setCheckoutIntent(): void {
  try {
    window.sessionStorage.setItem(INTENT, "1");
  } catch {}
}

export function hasCheckoutIntent(): boolean {
  try {
    return window.sessionStorage.getItem(INTENT) === "1";
  } catch {
    return false;
  }
}

export function clearCheckoutIntent(): void {
  try {
    window.sessionStorage.removeItem(INTENT);
  } catch {}
}
