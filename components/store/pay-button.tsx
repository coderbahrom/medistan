"use client";

import { useFormStatus } from "react-dom";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

/** Submits the payment form once: disabled while the buyer is being sent to PayPal. */
export function PayButton({ label, busyLabel }: { label: string; busyLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={cn(
        buttonVariants({ size: "lg" }),
        "h-11 w-full rounded-full bg-slate-900 px-6 text-sm text-white hover:bg-slate-800 disabled:opacity-60 sm:w-auto"
      )}
    >
      {pending ? busyLabel : label}
    </button>
  );
}
