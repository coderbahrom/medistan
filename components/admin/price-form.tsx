"use client";

import { useActionState } from "react";
import { saveProductPrices, type SavePricesState } from "@/app/admin/(panel)/prices/actions";

export interface PriceRow {
  id: string;
  label: string;
  sku: string | null;
  /** Price as it should appear in the input: "45.00" or "". */
  price: string;
  active: boolean;
  outOfStock: boolean;
  /** "YYYY-MM-DD", or "" when no date is given. */
  restockOn: string;
}

const INITIAL: SavePricesState = { status: "idle" };

export function PriceForm({
  productSlug,
  productName,
  rows,
  today,
}: {
  productSlug: string;
  productName: string;
  rows: PriceRow[];
  /** "YYYY-MM-DD", from the server, so the page and the browser agree on the day. */
  today: string;
}) {
  const [state, formAction, pending] = useActionState(saveProductPrices, INITIAL);
  // React resets a form to its default values once its action finishes. After
  // a rejected save those defaults are what was typed, so nothing is lost.
  const typed = state.status === "error" ? state.values : undefined;

  return (
    <form action={formAction}>
      <input type="hidden" name="productSlug" value={productSlug} />
      <table className="w-full table-fixed text-sm">
        <colgroup>
          <col className="w-[20%]" />
          <col className="w-[16%]" />
          <col className="w-[22%]" />
          <col className="w-[10%]" />
          <col />
        </colgroup>
        <thead className="text-[10px] uppercase tracking-wider text-slate-500">
          <tr>
            <th className="py-2 text-start font-semibold">Size</th>
            <th className="py-2 text-start font-semibold">Model</th>
            <th className="py-2 text-start font-semibold">Price, USD</th>
            <th className="py-2 text-center font-semibold">On sale</th>
            <th className="py-2 ps-3 text-start font-semibold">Stock</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row) => (
            <tr key={row.id}>
              <td className="py-2.5 font-medium text-slate-900">
                <input type="hidden" name="variantId" value={row.id} />
                {row.label}
              </td>
              <td className="py-2.5 text-xs text-slate-500">{row.sku ?? "—"}</td>
              <td className="py-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-400">$</span>
                  <input
                    name={`price:${row.id}`}
                    defaultValue={typed?.[row.id]?.price ?? row.price}
                    inputMode="decimal"
                    placeholder="on request"
                    aria-label={`${productName} ${row.label} price`}
                    className="h-9 w-28 rounded-lg border border-slate-300 bg-white px-2.5 text-sm outline-none placeholder:text-slate-400 focus-visible:border-slate-500"
                  />
                </div>
              </td>
              <td className="py-2.5 text-center">
                <input
                  type="checkbox"
                  name={`active:${row.id}`}
                  defaultChecked={typed?.[row.id]?.active ?? row.active}
                  aria-label={`${productName} ${row.label} on sale`}
                  className="h-4 w-4 rounded border-slate-300 accent-slate-900"
                />
              </td>
              <td className="py-2.5 ps-3">
                {/* The date shows only beside a ticked box. That is left to CSS: a box
                    React controls is unticked again when the form resets after a save. */}
                <div className="group flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <label className="flex cursor-pointer items-center gap-2 text-xs whitespace-nowrap text-slate-700">
                    <input
                      type="checkbox"
                      name={`stock:${row.id}`}
                      defaultChecked={typed?.[row.id]?.outOfStock ?? row.outOfStock}
                      className="h-4 w-4 rounded border-slate-300 accent-amber-600"
                    />
                    Out of stock
                  </label>
                  <label className="hidden items-center gap-1.5 text-xs text-slate-500 group-has-[:checked]:flex">
                    back by
                    <input
                      type="date"
                      name={`restock:${row.id}`}
                      defaultValue={typed?.[row.id]?.restockOn ?? row.restockOn}
                      aria-label={`${productName} ${row.label} expected back by`}
                      className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-900 outline-none focus-visible:border-slate-500"
                    />
                  </label>
                </div>
                {row.outOfStock && row.restockOn !== "" && row.restockOn < today && (
                  <p className="mt-1 text-[11px] text-red-700">
                    That date has passed. Buyers now see “Out of stock” with no date.
                  </p>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-4 flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="h-9 rounded-full bg-slate-900 px-5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
        >
          {pending ? "Saving…" : "Save"}
        </button>
        {state.status === "saved" && !pending && (
          <span role="status" className="text-xs font-medium text-emerald-700">Saved</span>
        )}
        {state.status === "error" && !pending && (
          <span role="alert" className="text-xs text-red-700">{state.message}</span>
        )}
      </div>
    </form>
  );
}
