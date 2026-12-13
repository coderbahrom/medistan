"use client";

import { useActionState } from "react";
import { updateOrder, type UpdateOrderState } from "@/app/admin/(panel)/orders/actions";
import { CARRIERS, ORDER_STATUSES, type OrderStatusValue } from "@/lib/order-shared";

const STATUS_LABEL: Record<OrderStatusValue, string> = {
  pending: "New — not confirmed yet",
  confirmed: "Confirmed — awaiting payment",
  paid: "Paid",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

const INITIAL: UpdateOrderState = { status: "idle" };
const label = "mb-1.5 block text-xs font-medium text-slate-700";
const control = "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus-visible:border-slate-500";

export function OrderForm({
  orderId,
  status,
  shipping,
  carrier,
  trackingNumber,
}: {
  orderId: string;
  status: OrderStatusValue;
  /** Shipping cost as text for the input: "35.00" or "". */
  shipping: string;
  carrier: string;
  trackingNumber: string;
}) {
  const [state, formAction, pending] = useActionState(updateOrder, INITIAL);
  // React resets a form to its default values once its action finishes. After
  // a rejected save those defaults are what was typed, so nothing is lost.
  const shown = state.status === "error" ? state.values : { status, shipping, carrier, trackingNumber };
  // A <select> only reads its default at mount, so each one is keyed on the
  // value it should show; otherwise the reset would snap it back to the value
  // it had when the page loaded.

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="orderId" value={orderId} />
      <div>
        <label htmlFor="status" className={label}>Status</label>
        <select key={shown.status} id="status" name="status" defaultValue={shown.status} className={control}>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>{STATUS_LABEL[s]}</option>
          ))}
        </select>
        <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
          The buyer is emailed when the status changes. “Confirmed” sends the total with shipping and how to pay.
          An order can be marked shipped only once it is paid.
        </p>
      </div>
      <div>
        <label htmlFor="shipping" className={label}>Shipping cost, USD</label>
        <input id="shipping" name="shipping" defaultValue={shown.shipping} inputMode="decimal" placeholder="not set yet" className={control} />
      </div>
      <div>
        <label htmlFor="carrier" className={label}>Courier</label>
        <select key={shown.carrier} id="carrier" name="carrier" defaultValue={shown.carrier} className={control}>
          <option value="">—</option>
          {Object.entries(CARRIERS).map(([code, c]) => (
            <option key={code} value={code}>{c.name}</option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="trackingNumber" className={label}>Tracking number</label>
        <input id="trackingNumber" name="trackingNumber" defaultValue={shown.trackingNumber} maxLength={100} className={control} />
        <p className="mt-1.5 text-[11px] text-slate-500">The buyer sees this with a link to the courier&rsquo;s tracking page.</p>
      </div>

      {/* The panel is narrow: a refusal gets its own line above the button. */}
      {state.status === "error" && !pending && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs leading-relaxed text-red-800">{state.message}</p>
      )}
      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className="h-10 rounded-full bg-slate-900 px-6 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60">
          {pending ? "Saving…" : "Save"}
        </button>
        {state.status === "saved" && !pending && <span role="status" className="text-xs font-medium text-emerald-700">Saved</span>}
      </div>
    </form>
  );
}
