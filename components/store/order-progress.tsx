import { Check } from "lucide-react";
import type { OrderStatusValue } from "@/lib/order-shared";
import { cn } from "@/lib/utils";

/** The stages an order passes through, in order. A cancelled order is on none of them. */
const STEPS = ["pending", "confirmed", "paid", "shipped", "delivered"] as const;

export interface OrderProgressCopy {
  stepPlaced: string;
  stepConfirmed: string;
  stepPaid: string;
  stepShipped: string;
  stepDelivered: string;
}

/**
 * Where an order has got to: five stages on a line, the ones behind it
 * ticked. Shows nothing for a cancelled order.
 */
export function OrderProgress({ status, t }: { status: OrderStatusValue; t: OrderProgressCopy }) {
  const at = (STEPS as readonly string[]).indexOf(status);
  if (at < 0) return null;
  const labels = [t.stepPlaced, t.stepConfirmed, t.stepPaid, t.stepShipped, t.stepDelivered];

  return (
    <ol className="flex">
      {STEPS.map((step, i) => {
        const reached = i <= at;
        // The last stage reached is where the order is now; "delivered" is the end, so it is simply done.
        const current = i === at && step !== "delivered";
        return (
          <li key={step} aria-current={i === at ? "step" : undefined} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
            <div className="flex w-full items-center">
              <span className={cn("h-0.5 flex-1", i === 0 ? "bg-transparent" : reached ? "bg-slate-900" : "bg-slate-200")} />
              <span
                className={cn(
                  "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2",
                  current
                    ? "border-slate-900 bg-white"
                    : reached
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-white"
                )}
              >
                {current ? <span className="h-2 w-2 rounded-full bg-slate-900" /> : reached ? <Check className="h-3 w-3" strokeWidth={3} /> : null}
              </span>
              <span
                className={cn(
                  "h-0.5 flex-1",
                  i === STEPS.length - 1 ? "bg-transparent" : i < at ? "bg-slate-900" : "bg-slate-200"
                )}
              />
            </div>
            <span
              className={cn(
                "text-center text-[9.5px] leading-tight wrap-break-word sm:text-[11px]",
                reached ? "font-semibold text-slate-900" : "text-slate-400"
              )}
            >
              {labels[i]}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
