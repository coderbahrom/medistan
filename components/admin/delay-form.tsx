"use client";

import { useActionState } from "react";
import { clearOrderDelay, setOrderDelay, type DelayState } from "@/app/admin/(panel)/orders/actions";
import { DELAY_PRESETS } from "@/lib/order-shared";

const INITIAL: DelayState = { status: "idle" };
const label = "mb-1.5 block text-xs font-medium text-slate-700";
const control = "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus-visible:border-slate-500";

/**
 * "This order is waiting for stock": which lines, until when, and a word to
 * the buyer. Saving emails the buyer and puts the notice on their order.
 */
export function DelayForm({
  orderId,
  items,
  delayUntil,
  delayNote,
  tomorrow,
  language,
}: {
  orderId: string;
  items: { id: string; name: string; label: string; quantity: number; outOfStock: boolean }[];
  /** "YYYY-MM-DD" while the order is waiting, otherwise null. */
  delayUntil: string | null;
  delayNote: string | null;
  /** Earliest date that can be chosen, "YYYY-MM-DD". */
  tomorrow: string;
  /** The language the buyer is written to in, e.g. "Russian". */
  language: string;
}) {
  const [state, formAction, pending] = useActionState(setOrderDelay, INITIAL);
  const waiting = delayUntil !== null;
  const saved = [delayUntil, delayNote, ...items.map((item) => (item.outOfStock ? item.id : ""))].join("|");
  // React resets a form to its default values once its action finishes. After
  // a refusal those defaults are what was filled in, so nothing is lost.
  const shown =
    state.status === "error"
      ? state.values
      : {
          // One line only: that is the one.
          itemIds: items.filter((item) => item.outOfStock || (!waiting && items.length === 1)).map((item) => item.id),
          days: waiting ? "" : "14",
          date: delayUntil ?? "",
          note: delayNote ?? "",
        };

  return (
    <div className="space-y-4">
      {/* Keyed on what is saved, so the fields start afresh when the notice is sent, changed or removed. */}
      <form key={saved} action={formAction} className="space-y-4">
        <input type="hidden" name="orderId" value={orderId} />

        <fieldset>
          <legend className={label}>Out of stock</legend>
          <div className="space-y-1.5">
            {items.map((item) => (
              <label key={item.id} className="flex cursor-pointer items-start gap-2 text-xs leading-snug text-slate-700">
                <input
                  type="checkbox"
                  name="itemId"
                  value={item.id}
                  defaultChecked={shown.itemIds.includes(item.id)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-slate-900"
                />
                <span>
                  <span className="font-medium text-slate-900">{item.name}</span> {item.label} × {item.quantity}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="delay-days" className={label}>Expected in</label>
            {/* A <select> only reads its default at mount, so it is keyed on the value it should show. */}
            <select key={shown.days} id="delay-days" name="days" defaultValue={shown.days} className={control}>
              <option value="">—</option>
              {DELAY_PRESETS.map((p) => (
                <option key={p.days} value={p.days}>{p.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="delay-date" className={label}>or on</label>
            <input id="delay-date" name="date" type="date" min={tomorrow} defaultValue={shown.date} className={control} />
          </div>
        </div>

        <div>
          <label htmlFor="delay-note" className={label}>Message to the buyer (optional)</label>
          <textarea
            id="delay-note"
            name="note"
            rows={3}
            maxLength={600}
            defaultValue={shown.note}
            placeholder="e.g. The next shipment from the factory lands on the 20th."
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus-visible:border-slate-500"
          />
          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
            Shown as you write it. The rest of the email and the notice on the order are in {language}, the
            buyer&rsquo;s language, and offer a cancellation with a full refund to a buyer who will not wait.
          </p>
        </div>

        {state.status === "error" && !pending && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs leading-relaxed text-red-800">{state.message}</p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={pending} className="h-10 rounded-full bg-slate-900 px-5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60">
            {pending ? "Sending…" : waiting ? "Update and email the buyer" : "Email the buyer"}
          </button>
          {state.status === "saved" && !pending && (
            <span role="status" className="text-xs font-medium text-emerald-700">
              {state.emailed ? "Buyer emailed" : "Nothing changed — no email sent"}
            </span>
          )}
        </div>
      </form>

      {waiting && (
        <form action={clearOrderDelay} className="space-y-3 border-t border-slate-200 pt-4">
          <input type="hidden" name="orderId" value={orderId} />
          <label className="flex cursor-pointer items-start gap-2 text-xs leading-snug text-slate-700">
            <input type="checkbox" name="tell" defaultChecked className="mt-0.5 h-4 w-4 shrink-0 accent-slate-900" />
            Email the buyer that the stock is in
          </label>
          <button type="submit" className="h-10 rounded-full border border-slate-300 bg-white px-5 text-xs font-medium text-slate-900 hover:bg-slate-50">
            Stock is in — remove the notice
          </button>
        </form>
      )}
    </div>
  );
}
