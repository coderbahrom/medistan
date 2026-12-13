"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Minus, PackageX, Plus, ShoppingCart } from "lucide-react";
import { fill } from "@/lib/catalog";
import { formatDay } from "@/lib/order-shared";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { addToCart } from "./add-to-cart";
import { formatUsd } from "./cart-events";

export interface PurchaseCopy {
  size: string;
  quantity: string;
  priceOnRequest: string;
  addToCart: string;
  added: string;
  viewCart: string;
  errCart: string;
  outOfStock: string;
  /** "Expected back by {date}" */
  restockBy: string;
  outOfStockNote: string;
  /** "Minimum order: {amount}" */
  minimumOrder: string;
}

interface Variant {
  id: string;
  label: string;
  priceUsdCents: number | null;
  outOfStock: boolean;
  restockOn: string | null;
}

const buyable = (v: Variant) => v.priceUsdCents !== null && !v.outOfStock;

type Viewer = "signed-out" | "no-profile" | "ok";

type Load =
  | { state: "loading" }
  | { state: "ok"; viewer: Viewer; variants: Variant[]; minimumOrderCents: number }
  | { state: "error" };

const MAX_QUANTITY = 999;

/**
 * The buy box on a product page. The page is static; sizes and prices are
 * fetched here and shown to everyone. A buyer's cart is kept in their account;
 * a visitor's is kept in the browser until they sign in to order.
 */
export function ProductPurchase({
  productSlug,
  lang,
  t,
}: {
  productSlug: string;
  lang: string;
  t: PurchaseCopy;
}) {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [selected, setSelected] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [status, setStatus] = useState<"idle" | "busy" | "added" | "error">("idle");

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/store/variants?product=${encodeURIComponent(productSlug)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data: { viewer: Viewer; variants: Variant[]; minimumOrderCents?: number }) => {
        if (cancelled) return;
        setLoad({ state: "ok", viewer: data.viewer, variants: data.variants, minimumOrderCents: data.minimumOrderCents ?? 0 });
        // Preselect the first size that can actually be bought.
        setSelected((data.variants.find(buyable) ?? data.variants[0])?.id ?? null);
      })
      .catch(() => !cancelled && setLoad({ state: "error" }));
    return () => {
      cancelled = true;
    };
  }, [productSlug]);

  const box = "mt-6 rounded-2xl border border-slate-200 bg-slate-50/60 p-5";

  if (load.state === "loading") {
    return <div className={cn(box, "h-28 animate-pulse")} aria-hidden />;
  }
  // If prices cannot be loaded the WhatsApp quote button below still works.
  if (load.state === "error") return null;

  if (load.variants.length === 0) return null;
  const current = load.variants.find((v) => v.id === selected) ?? null;
  const canBuy = current !== null && buyable(current);
  const waiting = current !== null && current.priceUsdCents !== null && current.outOfStock;

  const viewer = load.viewer;

  async function add() {
    if (!current || current.priceUsdCents === null || current.outOfStock) return;
    setStatus("busy");
    try {
      await addToCart({ variantId: current.id, quantity, priceUsdCents: current.priceUsdCents }, viewer === "ok");
      setStatus("added");
    } catch {
      setStatus("error");
    }
  }

  return (
    <div className={box}>
      <fieldset>
        <legend className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">{t.size}</legend>
        <div className="flex flex-wrap gap-2">
          {load.variants.map((v) => (
            <label
              key={v.id}
              className={cn(
                "cursor-pointer rounded-xl border px-3.5 py-2 text-start transition-colors",
                v.id === selected ? "border-slate-900 bg-white ring-1 ring-slate-900" : "border-slate-200 bg-white hover:border-slate-400"
              )}
            >
              <input
                type="radio"
                name="variant"
                value={v.id}
                checked={v.id === selected}
                onChange={() => {
                  setSelected(v.id);
                  setStatus("idle");
                }}
                className="sr-only"
              />
              <span className="block text-xs font-semibold text-slate-900"><bdi>{v.label}</bdi></span>
              <span className="block text-xs text-slate-600">
                {v.priceUsdCents === null ? t.priceOnRequest : formatUsd(v.priceUsdCents)}
              </span>
              {v.outOfStock && v.priceUsdCents !== null && (
                <span className="mt-0.5 block text-[11px] font-medium text-amber-700">{t.outOfStock}</span>
              )}
            </label>
          ))}
        </div>
      </fieldset>

      {canBuy && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <div className="flex h-11 items-center rounded-full border border-slate-300 bg-white" role="group" aria-label={t.quantity}>
            <button type="button" aria-label="−" onClick={() => setQuantity((q) => Math.max(1, q - 1))} className="flex h-11 w-10 items-center justify-center text-slate-600 hover:text-slate-900">
              <Minus className="h-3.5 w-3.5" />
            </button>
            <input
              aria-label={t.quantity}
              inputMode="numeric"
              value={quantity}
              onChange={(e) => {
                const n = Number(e.target.value.replace(/\D/g, ""));
                setQuantity(Math.min(MAX_QUANTITY, Math.max(1, n || 1)));
              }}
              className="w-10 bg-transparent text-center text-sm font-medium outline-none"
            />
            <button type="button" aria-label="+" onClick={() => setQuantity((q) => Math.min(MAX_QUANTITY, q + 1))} className="flex h-11 w-10 items-center justify-center text-slate-600 hover:text-slate-900">
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={add}
            disabled={status === "busy"}
            className={cn(buttonVariants({ size: "lg" }), "h-11 rounded-full bg-slate-900 px-6 text-sm text-white hover:bg-slate-800 disabled:opacity-60")}
          >
            <ShoppingCart className="me-2 h-4 w-4" />
            {t.addToCart}
          </button>
          <span className="text-sm font-semibold text-slate-900">
            {formatUsd((current.priceUsdCents ?? 0) * quantity)}
          </span>
        </div>
      )}

      {waiting && (
        <div role="status" className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-amber-950">
          <PackageX className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden />
          <div className="text-xs leading-relaxed">
            <p className="font-semibold">
              {t.outOfStock}
              {current.restockOn && <> — {fill(t.restockBy, { date: formatDay(current.restockOn, lang) })}</>}
            </p>
            <p className="mt-0.5 text-amber-900">{t.outOfStockNote}</p>
          </div>
        </div>
      )}

      {load.minimumOrderCents > 0 && load.variants.some((v) => v.priceUsdCents !== null) && (
        <p className="mt-3 text-[11px] text-slate-500">
          {fill(t.minimumOrder, { amount: formatUsd(load.minimumOrderCents) })}
        </p>
      )}

      {status === "added" && (
        <p role="status" className="mt-3 text-xs text-emerald-700">
          {t.added}{" "}
          <Link href={`/${lang}/cart`} className="font-semibold underline underline-offset-4">{t.viewCart}</Link>
        </p>
      )}
      {status === "error" && (
        <p role="alert" className="mt-3 text-xs text-red-700">{t.errCart}</p>
      )}
    </div>
  );
}
