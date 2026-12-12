"use client";

import { useActionState } from "react";
import { savePaymentInstructions, type SettingsState } from "@/app/admin/(panel)/settings/actions";

const INITIAL: SettingsState = { status: "idle" };

export function PaymentInstructionsForm({ value, maxLength }: { value: string; maxLength: number }) {
  const [state, formAction, pending] = useActionState(savePaymentInstructions, INITIAL);
  // React resets the form once the action finishes; after a rejected save the
  // default is what was typed, so nothing is lost.
  const shown = state.status === "error" ? state.value : value;

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <label htmlFor="paymentInstructions" className="mb-1.5 block text-xs font-medium text-slate-700">
          Payment instructions
        </label>
        <textarea
          key={shown}
          id="paymentInstructions"
          name="paymentInstructions"
          defaultValue={shown}
          rows={9}
          maxLength={maxLength}
          placeholder={"Bank: …\nAccount holder: …\nAccount number: …\nSWIFT: …"}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm leading-relaxed outline-none focus-visible:border-slate-500"
        />
        <p className="mt-1.5 text-xs text-slate-500">
          Shown exactly as written, in every language of the site, so write it in English. Leave it empty and the buyer is
          told that payment details will follow by email.
        </p>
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
