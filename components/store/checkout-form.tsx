"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { track } from "@/lib/analytics";
import { fill } from "@/lib/catalog";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fieldInput, fieldLabel } from "@/components/auth/clinic-fields";
import { announceCartChanged, formatUsd } from "./cart-events";

export interface CheckoutCopy {
  shippingAddress: string;
  recipientName: string;
  clinicName: string;
  phone: string;
  country: string;
  countryPlaceholder: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  region: string;
  postalCode: string;
  orderNote: string;
  dealerCheckbox: string;
  dealerCheckboxHelp: string;
  placeOrder: string;
  placing: string;
  checkoutNote: string;
  errAddress: string;
  errEmptyCart: string;
  /** "The minimum order is {amount}…" */
  errMinimum: string;
  errOrder: string;
}

export interface CheckoutDefaults {
  recipientName: string;
  clinicName: string;
  phone: string;
  country: string;
}

export function CheckoutForm({
  lang,
  t,
  countries,
  defaults,
}: {
  lang: string;
  t: CheckoutCopy;
  countries: { code: string; name: string }[];
  defaults: CheckoutDefaults;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const response = await fetch("/api/orders", { method: "POST", body: new FormData(event.currentTarget) });
      const data = (await response.json()) as { id?: string; number?: number; test?: boolean; error?: string; minimumCents?: number };
      if (response.ok && data.id) {
        // Not "purchase": no money has changed hands when an order is placed.
        if (!data.test) track("order_placed", { order_number: data.number });
        announceCartChanged(0);
        router.push(`/${lang}/account/orders/${data.id}?placed=1`);
        return;
      }
      setError(
        data.error === "address"
          ? t.errAddress
          : data.error === "empty-cart"
            ? t.errEmptyCart
            : data.error === "below-minimum" && typeof data.minimumCents === "number"
              ? fill(t.errMinimum, { amount: formatUsd(data.minimumCents) })
              : t.errOrder
      );
    } catch {
      setError(t.errOrder);
    }
    setBusy(false);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <input type="hidden" name="locale" value={lang} />
      <h2 className="text-lg font-semibold tracking-tight text-slate-900">{t.shippingAddress}</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="recipientName" className={fieldLabel}>{t.recipientName}</label>
          <Input id="recipientName" name="recipientName" required maxLength={120} autoComplete="name" defaultValue={defaults.recipientName} className={fieldInput} />
        </div>
        <div>
          <label htmlFor="clinicName" className={fieldLabel}>{t.clinicName}</label>
          <Input id="clinicName" name="clinicName" required maxLength={200} autoComplete="organization" defaultValue={defaults.clinicName} className={fieldInput} />
        </div>
      </div>
      <div>
        <label htmlFor="addressLine1" className={fieldLabel}>{t.addressLine1}</label>
        <Input id="addressLine1" name="addressLine1" required maxLength={200} autoComplete="address-line1" className={fieldInput} />
      </div>
      <div>
        <label htmlFor="addressLine2" className={fieldLabel}>{t.addressLine2}</label>
        <Input id="addressLine2" name="addressLine2" maxLength={200} autoComplete="address-line2" className={fieldInput} />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="city" className={fieldLabel}>{t.city}</label>
          <Input id="city" name="city" required maxLength={100} autoComplete="address-level2" className={fieldInput} />
        </div>
        <div>
          <label htmlFor="region" className={fieldLabel}>{t.region}</label>
          <Input id="region" name="region" maxLength={100} autoComplete="address-level1" className={fieldInput} />
        </div>
        <div>
          <label htmlFor="postalCode" className={fieldLabel}>{t.postalCode}</label>
          <Input id="postalCode" name="postalCode" required maxLength={20} autoComplete="postal-code" dir="ltr" className={fieldInput} />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="country" className={fieldLabel}>{t.country}</label>
          <select
            id="country"
            name="country"
            required
            defaultValue={defaults.country}
            autoComplete="country"
            className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <option value="" disabled>{t.countryPlaceholder}</option>
            {countries.map((c) => (
              <option key={c.code} value={c.code}>{c.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="phone" className={fieldLabel}>{t.phone}</label>
          <Input id="phone" name="phone" type="tel" required maxLength={40} autoComplete="tel" dir="ltr" defaultValue={defaults.phone} className={fieldInput} />
        </div>
      </div>
      <div>
        <label htmlFor="note" className={fieldLabel}>{t.orderNote}</label>
        <textarea
          id="note"
          name="note"
          maxLength={1000}
          rows={3}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
        <label className="flex cursor-pointer items-start gap-3 text-sm font-medium text-slate-900">
          <input type="checkbox" name="dealer" className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-slate-900" />
          {t.dealerCheckbox}
        </label>
        <p className="mt-1.5 ps-7 text-xs leading-relaxed text-slate-600">{t.dealerCheckboxHelp}</p>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>
      )}

      <p className="text-xs leading-relaxed text-slate-500">{t.checkoutNote}</p>
      <button
        type="submit"
        disabled={busy}
        className={cn(buttonVariants({ size: "lg" }), "h-12 rounded-full bg-slate-900 px-8 text-[15px] text-white hover:bg-slate-800 disabled:opacity-60")}
      >
        {busy ? t.placing : t.placeOrder}
      </button>
    </form>
  );
}
