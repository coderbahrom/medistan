"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { onCartChanged } from "./cart-events";
import { guestCount, mergeGuestCart, subscribeGuestCart } from "./guest-cart";

/**
 * Navbar cart icon with a count, shown to everyone. A visitor's count comes
 * from the cart in their browser; a buyer's from their account — and when a
 * buyer arrives with a browser cart, it is moved into the account here.
 */
export function CartLink({ lang, label }: { lang: string; label: string }) {
  const { data: session } = authClient.useSession();
  const signedIn = Boolean(session);
  const inBrowser = useSyncExternalStore(subscribeGuestCart, guestCount, () => 0);
  const [inAccount, setInAccount] = useState<number | null>(null);

  useEffect(() => {
    if (!signedIn) return;
    let cancelled = false;
    mergeGuestCart()
      .then((merged) => merged ?? fetch("/api/cart").then((r) => (r.ok ? r.json() : null)))
      .then((cart: { state?: string; count: number } | null) => {
        // An account without clinic details has no cart yet; its browser cart still counts.
        if (!cancelled && cart && cart.state !== "signed-out" && cart.state !== "no-profile") {
          setInAccount(cart.count);
        }
      })
      .catch(() => {});
    const stop = onCartChanged(setInAccount);
    return () => {
      cancelled = true;
      stop();
    };
  }, [signedIn]);

  const count = signedIn && inAccount !== null ? inAccount : inBrowser;

  return (
    <Link
      href={`/${lang}/cart`}
      aria-label={count > 0 ? `${label} (${count})` : label}
      className="relative flex h-9 w-9 items-center justify-center rounded-full text-slate-700 hover:bg-slate-100 hover:text-slate-900"
    >
      <ShoppingCart className="h-4 w-4" />
      {count > 0 && (
        <span className="absolute -end-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-slate-900 px-1 text-[10px] font-semibold text-white">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}
