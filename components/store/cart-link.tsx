"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { onCartChanged } from "./cart-events";

/** Navbar cart icon with a count. Rendered only for signed-in visitors. */
export function CartLink({ lang, label }: { lang: string; label: string }) {
  const { data: session } = authClient.useSession();
  const signedIn = Boolean(session);
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!signedIn) return;
    let cancelled = false;
    fetch("/api/cart")
      .then((r) => (r.ok ? r.json() : null))
      .then((cart: { count: number } | null) => {
        if (!cancelled && cart) setCount(cart.count);
      })
      .catch(() => {});
    const stop = onCartChanged(setCount);
    return () => {
      cancelled = true;
      stop();
    };
  }, [signedIn]);

  if (!signedIn) return null;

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
