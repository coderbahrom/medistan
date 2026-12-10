"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Minus, Plus, ShoppingCart } from "lucide-react";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { announceCartChanged, formatUsd } from "./cart-events";

export interface PurchaseCopy {
  signInForPrices: string;
  addDetailsForPrices: string;
  addDetails: string;
  size: string;
  quantity: string;
  priceOnRequest: string;
  addToCart: string;
  added: string;
  viewCart: string;
  errCart: string;
  signIn: string;
  createAccount: string;
}

interface Variant {
  id: string;
  label: string;
  priceUsdCents: number | null;
}

type Load =
  | { state: "loading" }
  | { state: "signed-out" }
  | { state: "no-profile" }
  | { state: "ok"; variants: Variant[] }
  | { state: "error" };

const MAX_QUANTITY = 999;

/**
 * The buy box on a product page. The page is static; this asks the server who
 * is looking and shows prices only to signed-in buyers with clinic details.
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
      .then((data: { state: "signed-out" | "no-profile" } | { state: "ok"; variants: Variant[] }) => {
        if (cancelled) return;
        setLoad(data);
        if (data.state === "ok") {
          // Preselect the first size that can actually be bought.
          setSelected((data.variants.find((v) => v.priceUsdCents !== null) ?? data.variants[0])?.id ?? null);
        }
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

  if (load.state === "signed-out") {
    return (
      <div className={box}>
        <p className="text-sm text-slate-700">{t.signInForPrices}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href={`/${lang}/login`} className={cn(buttonVariants({ size: "sm" }), "h-9 rounded-full bg-slate-900 px-5 text-xs text-white hover:bg-slate-800")}>
            {t.signIn}
          </Link>
          <Link href={`/${lang}/register`} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-9 rounded-full border-slate-300 bg-white px-5 text-xs")}>
            {t.createAccount}
          </Link>
        </div>
      </div>
    );
  }

  if (load.state === "no-profile") {
    return (
      <div className={box}>
        <p className="text-sm text-slate-700">{t.addDetailsForPrices}</p>
        <Link href={`/${lang}/account`} className={cn(buttonVariants({ size: "sm" }), "mt-3 h-9 rounded-full bg-slate-900 px-5 text-xs text-white hover:bg-slate-800")}>
          {t.addDetails}
        </Link>
      </div>
    );
  }

  if (load.variants.length === 0) return null;
  const current = load.variants.find((v) => v.id === selected) ?? null;
  const canBuy = current !== null && current.priceUsdCents !== null;

  async function addToCart() {
    if (!current || !canBuy) return;
    setStatus("busy");
    try {
      const response = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ variantId: current.id, quantity, mode: "add" }),
      });
      if (!response.ok) throw new Error();
      const cart = (await response.json()) as { count: number };
      announceCartChanged(cart.count);
      track("add_to_cart", {
        currency: "USD",
        value: ((current.priceUsdCents ?? 0) * quantity) / 100,
        item_id: current.id,
        quantity,
      });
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
            onClick={addToCart}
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
