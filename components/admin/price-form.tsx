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
}

const INITIAL: SavePricesState = { status: "idle" };

export function PriceForm({
  productSlug,
  productName,
  rows,
}: {
  productSlug: string;
  productName: string;
  rows: PriceRow[];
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
          <col className="w-[30%]" />
          <col className="w-[25%]" />
          <col />
          <col className="w-20" />
        </colgroup>
        <thead className="text-[10px] uppercase tracking-wider text-slate-500">
          <tr>
            <th className="py-2 text-start font-semibold">Size</th>
            <th className="py-2 text-start font-semibold">Model</th>
            <th className="py-2 text-start font-semibold">Price, USD</th>
            <th className="py-2 text-end font-semibold">On sale</th>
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
              <td className="py-2.5 text-end">
                <input
                  type="checkbox"
                  name={`active:${row.id}`}
                  defaultChecked={typed?.[row.id]?.active ?? row.active}
                  aria-label={`${productName} ${row.label} on sale`}
                  className="h-4 w-4 rounded border-slate-300 accent-slate-900"
                />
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
