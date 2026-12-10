"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Minus, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { announceCartChanged, formatUsd } from "./cart-events";

export interface CartCopy {
  cartEmpty: string;
  browseProducts: string;
  unitPrice: string;
  quantity: string;
  subtotal: string;
  total: string;
  remove: string;
  unavailable: string;
  totalNote: string;
  errCart: string;
  proceedToCheckout: string;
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
}

interface CartData {
  lines: CartLineView[];
  count: number;
  totalCents: number;
}

const MAX_QUANTITY = 999;

export function CartView({ initial, lang, t }: { initial: CartData; lang: string; t: CartCopy }) {
  const [cart, setCart] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function send(request: Promise<Response>) {
    setBusy(true);
    setFailed(false);
    try {
      const response = await request;
      if (!response.ok) throw new Error();
      const next = (await response.json()) as CartData;
      setCart(next);
      announceCartChanged(next.count);
    } catch {
      setFailed(true);
    }
    setBusy(false);
  }

  const setQuantity = (variantId: string, quantity: number) =>
    send(
      fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ variantId, quantity, mode: "set" }),
      })
    );

  const remove = (variantId: string) =>
    send(fetch(`/api/cart?variantId=${encodeURIComponent(variantId)}`, { method: "DELETE" }));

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
              <div className="min-w-0 flex-1">
                <Link href={`/${lang}/products/${line.productSlug}`} className="text-sm font-semibold text-slate-900 hover:underline">
                  <bdi>{line.productName}</bdi>
                </Link>
                <div className="mt-0.5 text-xs text-slate-500"><bdi>{line.label}</bdi></div>
                <div className="mt-1 text-xs text-slate-600">
                  {available ? (
                    <>{t.unitPrice}: {formatUsd(line.unitPriceCents!)}</>
                  ) : (
                    <span className="font-medium text-amber-700">{t.unavailable}</span>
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

              <div className="w-24 text-end text-sm font-semibold text-slate-900">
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
        {cart.count > 0 && (
          <Link
            href={`/${lang}/checkout`}
            className={cn(buttonVariants({ size: "lg" }), "mt-4 h-12 rounded-full bg-slate-900 px-8 text-[15px] text-white hover:bg-slate-800")}
          >
            {t.proceedToCheckout}
          </Link>
        )}
      </div>
    </div>
  );
}
