"use client";

import { useEffect, useState } from "react";
import { Check, PackageX, ShoppingCart } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { fill } from "@/lib/catalog";
import { formatDay } from "@/lib/order-shared";
import { cn } from "@/lib/utils";
import { addToCart } from "./add-to-cart";
import { formatUsd } from "./cart-events";

export interface QuickBuyCopy {
  size: string;
  priceOnRequest: string;
  addToCart: string;
  added: string;
  addedShort: string;
  errCart: string;
  outOfStock: string;
  /** "Expected back by {date}" */
  restockBy: string;
}

export interface QuickBuySize {
  id: string;
  label: string;
  priceUsdCents: number | null;
  outOfStock: boolean;
  restockOn: string | null;
}

/**
 * The price and the "Add to cart" button on a product card: pick a size, add
 * one. Quantities, and sizes without a price, are on the product's own page.
 */
export function QuickBuy({ sizes, lang, t }: { sizes: QuickBuySize[]; lang: string; t: QuickBuyCopy }) {
  const priced = sizes.filter((s): s is QuickBuySize & { priceUsdCents: number } => s.priceUsdCents !== null);
  const { data: session } = authClient.useSession();
  // Start on a size that is in stock; a card of nothing but out-of-stock sizes says so.
  const first = priced.find((s) => !s.outOfStock) ?? priced[0];
  const [selected, setSelected] = useState(first?.id);
  const [status, setStatus] = useState<"idle" | "busy" | "added" | "error">("idle");

  // "Added" is a moment, not a state: the button is ready for the next one.
  useEffect(() => {
    if (status !== "added") return;
    const timer = window.setTimeout(() => setStatus("idle"), 2200);
    return () => window.clearTimeout(timer);
  }, [status]);

  if (priced.length === 0) {
    return <p className="text-sm font-medium text-slate-500">{t.priceOnRequest}</p>;
  }
  const current = priced.find((s) => s.id === selected) ?? first;

  async function add() {
    if (current.outOfStock) return;
    setStatus("busy");
    try {
      await addToCart({ variantId: current.id, quantity: 1, priceUsdCents: current.priceUsdCents }, Boolean(session));
      setStatus("added");
    } catch {
      setStatus("error");
    }
  }

  return (
    <div>
      <div className="flex flex-wrap-reverse items-center justify-between gap-x-2 gap-y-1.5">
        {priced.length > 1 ? (
          <select
            aria-label={t.size}
            value={current.id}
            onChange={(e) => {
              setSelected(e.target.value);
              setStatus("idle");
            }}
            className="h-9 min-w-24 flex-1 cursor-pointer rounded-full border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 outline-none focus-visible:border-slate-900 focus-visible:ring-1 focus-visible:ring-slate-900"
          >
            {priced.map((s) => (
              <option key={s.id} value={s.id}>
                {s.outOfStock ? `${s.label} — ${t.outOfStock}` : s.label}
              </option>
            ))}
          </select>
        ) : (
          <span className="flex h-9 items-center text-xs font-medium whitespace-nowrap text-slate-600">
            <bdi>{current.label}</bdi>
          </span>
        )}
        <span className="shrink-0 text-base font-semibold text-slate-900">{formatUsd(current.priceUsdCents)}</span>
      </div>

      {current.outOfStock ? (
        <div className="mt-2.5">
          <p className="flex min-h-10 w-full items-center justify-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-2 text-center text-xs leading-tight font-semibold text-amber-900">
            <PackageX className="h-3.5 w-3.5 shrink-0" aria-hidden />
            {t.outOfStock}
          </p>
          {current.restockOn && (
            <p className="mt-1.5 text-center text-[11px] leading-snug text-slate-600">
              {fill(t.restockBy, { date: formatDay(current.restockOn, lang) })}
            </p>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={add}
          disabled={status === "busy"}
          className={cn(
            "mt-2.5 flex min-h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-full px-3 py-2 text-center text-xs leading-tight font-semibold text-white transition-colors disabled:opacity-60",
            status === "added" ? "bg-emerald-600" : "bg-slate-900 hover:bg-slate-800"
          )}
        >
          {status === "added" ? <Check className="h-3.5 w-3.5 shrink-0" /> : <ShoppingCart className="h-3.5 w-3.5 shrink-0" />}
          {status === "added" ? t.addedShort : t.addToCart}
        </button>
      )}

      <p aria-live="polite" className="sr-only">
        {status === "added" ? t.added : ""}
      </p>
      {status === "error" && (
        <p role="alert" className="mt-2 text-xs text-red-700">
          {t.errCart}
        </p>
      )}
    </div>
  );
}
