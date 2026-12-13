"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Minus, Plus, Trash2 } from "lucide-react";
import { fill } from "@/lib/catalog";
import { formatDay } from "@/lib/order-shared";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { announceCartChanged, formatUsd } from "./cart-events";
import {
  clearCheckoutIntent,
  mergeGuestCart,
  previewGuestCart,
  removeGuestLine,
  setCheckoutIntent,
  setGuestLine,
} from "./guest-cart";

export interface CartCopy {
  cartEmpty: string;
  browseProducts: string;
  unitPrice: string;
  quantity: string;
  subtotal: string;
  total: string;
  remove: string;
  unavailable: string;
  outOfStock: string;
  /** "Expected back by {date}" */
  restockBy: string;
  totalNote: string;
  /** "The minimum order is {amount}. Add {more} more to place your order." */
  minimumOrderShort: string;
  errCart: string;
  proceedToCheckout: string;
  signInToOrder: string;
  addDetailsToOrder: string;
  addDetails: string;
  signIn: string;
}

export interface CartLineView {
  variantId: string;
  productSlug: string;
  productName: string;
  image: string;
  label: string;
  quantity: number;
  unitPriceCents: number | null;
  lineTotalCents: number | null;
  outOfStock: boolean;
  restockOn: string | null;
}

export interface CartData {
  lines: CartLineView[];
  count: number;
  totalCents: number;
}

const MAX_QUANTITY = 999;

/**
 * The cart page. A buyer (`viewer` "ok") edits the cart in their account,
 * passed in as `initial`. Anyone else edits the cart in their browser, which
 * is priced by the server on load, and is asked to sign in only to check out.
 */
export function CartView({
  initial,
  viewer,
  minimumCents,
  lang,
  t,
}: {
  initial: CartData | null;
  viewer: "signed-out" | "no-profile" | "ok";
  /** The smallest order the shop takes, by the cart total; 0 for none. */
  minimumCents: number;
  lang: string;
  t: CartCopy;
}) {
  const inAccount = viewer === "ok";
  const [cart, setCart] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (inAccount) {
      // Arrived from sign-in with a browser cart: it joins the account's cart.
      clearCheckoutIntent();
      mergeGuestCart().then((merged) => {
        if (cancelled || !merged) return;
        setCart(merged);
        announceCartChanged(merged.count);
      });
    } else {
      previewGuestCart().then((priced) => {
        if (cancelled) return;
        if (priced) setCart(priced);
        else setFailed(true);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [inAccount]);

  async function apply(next: Promise<CartData | null>) {
    setBusy(true);
    setFailed(false);
    const result = await next;
    if (result) {
      setCart(result);
      if (inAccount) announceCartChanged(result.count);
    } else {
      setFailed(true);
    }
    setBusy(false);
  }

  const fromAccount = (request: Promise<Response>) =>
    request.then((r) => (r.ok ? (r.json() as Promise<CartData>) : null)).catch(() => null);

  const setQuantity = (variantId: string, quantity: number) => {
    if (!inAccount) {
      setGuestLine(variantId, quantity);
      return apply(previewGuestCart());
    }
    return apply(
      fromAccount(
        fetch("/api/cart", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ variantId, quantity, mode: "set" }),
        })
      )
    );
  };

  const remove = (variantId: string) => {
    if (!inAccount) {
      removeGuestLine(variantId);
      return apply(previewGuestCart());
    }
    return apply(fromAccount(fetch(`/api/cart?variantId=${encodeURIComponent(variantId)}`, { method: "DELETE" })));
  };

  if (cart === null) {
    return failed ? (
      <p role="alert" className="mt-8 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{t.errCart}</p>
    ) : (
      <div className="mt-8 h-40 animate-pulse rounded-2xl border border-slate-200 bg-slate-50/60" aria-hidden />
    );
  }

  if (cart.lines.length === 0) {
    return (
      <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-10 text-center">
        <p className="font-serif text-xl italic text-slate-500">{t.cartEmpty}</p>
        <Link href={`/${lang}/products`} className={cn(buttonVariants({ size: "sm" }), "mt-5 h-10 rounded-full bg-slate-900 px-6 text-xs text-white hover:bg-slate-800")}>
          {t.browseProducts}
        </Link>
      </div>
    );
  }

  // Counted on what can be ordered: a line without a price or out of stock adds nothing.
  const tooSmall = cart.count > 0 && cart.totalCents < minimumCents;

  return (
    <div className={cn("mt-8", busy && "opacity-70")} aria-busy={busy}>
      <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
        {cart.lines.map((line) => {
          const available = line.unitPriceCents !== null;
          return (
            <li key={line.variantId} className="flex flex-wrap items-center gap-4 p-4 sm:p-5">
              <Link href={`/${lang}/products/${line.productSlug}`} className="relative h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-slate-50">
                <Image src={line.image} alt="" fill sizes="96px" className="object-contain p-1" />
              </Link>
              <div className="min-w-40 flex-1">
                <Link href={`/${lang}/products/${line.productSlug}`} className="text-sm font-semibold text-slate-900 hover:underline">
                  <bdi>{line.productName}</bdi>
                </Link>
                <div className="mt-0.5 text-xs text-slate-500"><bdi>{line.label}</bdi></div>
                <div className="mt-1 text-xs text-slate-600">
                  {available ? (
                    <>{t.unitPrice}: {formatUsd(line.unitPriceCents!)}</>
                  ) : (
                    <span className="font-medium text-amber-700">
                      {line.outOfStock ? t.outOfStock : t.unavailable}
                      {line.outOfStock && line.restockOn && (
                        <> — {fill(t.restockBy, { date: formatDay(line.restockOn, lang) })}</>
                      )}
                    </span>
                  )}
                </div>
              </div>

              {available && (
                <div className="flex h-10 items-center rounded-full border border-slate-300" role="group" aria-label={`${t.quantity}: ${line.productName} ${line.label}`}>
                  <button type="button" aria-label="−" disabled={busy || line.quantity <= 1} onClick={() => setQuantity(line.variantId, line.quantity - 1)} className="flex h-10 w-9 items-center justify-center text-slate-600 hover:text-slate-900 disabled:opacity-40">
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-8 text-center text-sm font-medium">{line.quantity}</span>
                  <button type="button" aria-label="+" disabled={busy || line.quantity >= MAX_QUANTITY} onClick={() => setQuantity(line.variantId, line.quantity + 1)} className="flex h-10 w-9 items-center justify-center text-slate-600 hover:text-slate-900 disabled:opacity-40">
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              <div className="ms-auto w-24 text-end text-sm font-semibold text-slate-900">
                {line.lineTotalCents !== null ? formatUsd(line.lineTotalCents) : "—"}
              </div>
              <button type="button" disabled={busy} onClick={() => remove(line.variantId)} aria-label={`${t.remove}: ${line.productName} ${line.label}`} className="flex h-9 w-9 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-red-600">
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          );
        })}
      </ul>

      {failed && (
        <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{t.errCart}</p>
      )}

      <div className="mt-6 flex flex-col items-end gap-1">
        <div className="flex items-baseline gap-4">
          <span className="text-xs uppercase tracking-[0.16em] text-slate-500">{t.total}</span>
          <span className="font-serif text-3xl tracking-tight text-slate-900">{formatUsd(cart.totalCents)}</span>
        </div>
        <p className="max-w-sm text-end text-[11px] text-slate-500">{t.totalNote}</p>
        {tooSmall && (
          <div role="status" className="mt-4 w-full max-w-sm rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-start text-sm leading-relaxed text-amber-950">
            {fill(t.minimumOrderShort, {
              amount: formatUsd(minimumCents),
              more: formatUsd(minimumCents - cart.totalCents),
            })}
            <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-amber-200" aria-hidden>
              <div className="h-full rounded-full bg-amber-600" style={{ width: `${Math.round((cart.totalCents / minimumCents) * 100)}%` }} />
            </div>
            <Link href={`/${lang}/products`} className="mt-2.5 inline-block text-xs font-semibold underline underline-offset-4">
              {t.browseProducts}
            </Link>
          </div>
        )}
        {tooSmall && (
          <span
            aria-disabled="true"
            className={cn(buttonVariants({ size: "lg" }), "mt-4 h-12 cursor-not-allowed rounded-full bg-slate-900 px-8 text-[15px] text-white opacity-40 hover:bg-slate-900")}
          >
            {t.proceedToCheckout}
          </span>
        )}
        {!tooSmall && cart.count > 0 && inAccount && (
          <Link
            href={`/${lang}/checkout`}
            className={cn(buttonVariants({ size: "lg" }), "mt-4 h-12 rounded-full bg-slate-900 px-8 text-[15px] text-white hover:bg-slate-800")}
          >
            {t.proceedToCheckout}
          </Link>
        )}
        {!tooSmall && cart.count > 0 && viewer === "signed-out" && (
          <>
            <Link
              href={`/${lang}/register`}
              onClick={setCheckoutIntent}
              className={cn(buttonVariants({ size: "lg" }), "mt-4 h-12 rounded-full bg-slate-900 px-8 text-[15px] text-white hover:bg-slate-800")}
            >
              {t.proceedToCheckout}
            </Link>
            <p className="mt-2 max-w-sm text-end text-xs text-slate-600">
              {t.signInToOrder}{" "}
              <Link href={`/${lang}/login`} onClick={setCheckoutIntent} className="font-semibold text-slate-900 underline underline-offset-4">
                {t.signIn}
              </Link>
            </p>
          </>
        )}
        {!tooSmall && cart.count > 0 && viewer === "no-profile" && (
          <>
            <Link
              href={`/${lang}/account`}
              onClick={setCheckoutIntent}
              className={cn(buttonVariants({ size: "lg" }), "mt-4 h-12 rounded-full bg-slate-900 px-8 text-[15px] text-white hover:bg-slate-800")}
            >
              {t.addDetails}
            </Link>
            <p className="mt-2 max-w-sm text-end text-xs text-slate-600">{t.addDetailsToOrder}</p>
          </>
        )}
      </div>
    </div>
  );
}
