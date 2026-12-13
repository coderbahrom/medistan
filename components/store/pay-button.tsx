"use client";

import { useFormStatus } from "react-dom";
import { PaypalLogo } from "./paypal-logo";

/**
 * The PayPal button, in PayPal's own gold with PayPal's logo, so a buyer
 * recognises where the payment goes. Submits the payment form once: disabled
 * while the buyer is being sent to PayPal.
 *
 * `label` is the full sentence ("Pay $145.00 with PayPal") for screen readers;
 * what is drawn is `short` ("Pay $145.00") followed by the logo.
 */
export function PayButton({ label, short, busyLabel }: { label: string; short: string; busyLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-label={pending ? busyLabel : label}
      className="flex min-h-12 w-full cursor-pointer flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-full bg-[#FFC439] px-7 py-2.5 text-[15px] font-semibold text-[#001C64] shadow-sm transition-colors hover:bg-[#F2BA36] focus-visible:ring-2 focus-visible:ring-[#0070E0] focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-default disabled:opacity-70 sm:w-auto sm:min-w-72"
    >
      {pending ? (
        busyLabel
      ) : (
        <>
          <span>{short}</span>
          <PaypalLogo className="h-[22px] w-auto shrink-0" />
        </>
      )}
    </button>
  );
}
