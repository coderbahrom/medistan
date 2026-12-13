"use client";

import { useActionState } from "react";
import { saveMinimumOrder, type SettingsState } from "@/app/admin/(panel)/settings/actions";

const INITIAL: SettingsState = { status: "idle" };

/** `value` is the minimum as text for the input: "500.00", or "0" for none. */
export function MinimumOrderForm({ value }: { value: string }) {
  const [state, formAction, pending] = useActionState(saveMinimumOrder, INITIAL);
  // React resets the form once the action finishes; after a rejected save the
  // default is what was typed, so nothing is lost.
  const shown = state.status === "error" ? state.value : value;

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <label htmlFor="minimumOrder" className="mb-1.5 block text-xs font-medium text-slate-700">
          Minimum order, USD
        </label>
        <div className="flex items-center gap-2">
          <span className="text-sm text-slate-400">$</span>
          <input
            key={shown}
            id="minimumOrder"
            name="minimumOrder"
            defaultValue={shown}
            inputMode="decimal"
            className="h-10 w-32 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus-visible:border-slate-500"
          />
        </div>
        <p className="mt-1.5 text-xs text-slate-500">Counted on the goods, before shipping. Enter 0 for no minimum.</p>
      </div>
      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className="h-10 rounded-full bg-slate-900 px-6 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60">
          {pending ? "Saving…" : "Save"}
        </button>
        {state.status === "saved" && !pending && <span role="status" className="text-xs font-medium text-emerald-700">Saved</span>}
        {state.status === "error" && !pending && <span role="alert" className="text-xs text-red-700">{state.message}</span>}
      </div>
    </form>
  );
}
