"use client";

import { useActionState } from "react";
import { setOrderPrices, type PricesState } from "@/app/admin/(panel)/orders/actions";

export interface PriceLine {
  id: string;
  name: string;
  label: string;
  quantity: number;
  /** The price on the line now, as text for the input: "28.00". */
  price: string;
  /** The shop's price when the order was placed, formatted: "$35.00". */
  list: string;
  /** The line is at an agreed price, not the shop's. */
  agreed: boolean;
}

const INITIAL: PricesState = { status: "idle" };

/** Agreed unit prices, line by line, for a new order. */
export function OrderPricesForm({ orderId, lines }: { orderId: string; lines: PriceLine[] }) {
  const [state, formAction, pending] = useActionState(setOrderPrices, INITIAL);
  // React resets a form to its default values once its action finishes. After
  // a rejected save those defaults are what was typed, so nothing is lost.
  const typed = state.status === "error" ? state.values : undefined;

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="orderId" value={orderId} />
      <ul className="space-y-3">
        {lines.map((line) => (
          <li key={line.id}>
            <label htmlFor={`price-${line.id}`} className="block text-xs font-medium text-slate-700">
              {line.name} <span className="font-normal text-slate-500">{line.label} × {line.quantity}</span>
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              <span className="text-sm text-slate-400">$</span>
              <input
                id={`price-${line.id}`}
                name={`price:${line.id}`}
                defaultValue={typed?.[line.id] ?? line.price}
                inputMode="decimal"
                required
                className="h-9 w-24 rounded-lg border border-slate-300 bg-white px-2.5 text-sm outline-none focus-visible:border-slate-500"
              />
              <span className="text-[11px] text-slate-500">
                each · shop price {line.list}
                {line.agreed && <span className="ms-1 font-semibold text-emerald-700">· agreed</span>}
              </span>
            </div>
          </li>
        ))}
      </ul>

      {state.status === "error" && !pending && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs leading-relaxed text-red-700">
          {state.message}
        </p>
      )}
      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="h-9 rounded-full bg-slate-900 px-5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
        >
          {pending ? "Saving…" : "Save prices"}
        </button>
        {state.status === "saved" && !pending && (
          <span role="status" className="text-xs font-medium text-emerald-700">
            {state.changed ? "Prices saved" : "Nothing changed"}
          </span>
        )}
      </div>
    </form>
  );
}
