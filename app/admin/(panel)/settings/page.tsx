import type { Metadata } from "next";
import { MinimumOrderForm } from "@/components/admin/minimum-order-form";
import { PaymentInstructionsForm } from "@/components/admin/payment-instructions-form";
import { requireAdmin } from "@/lib/admin";
import { paypalConfig } from "@/lib/paypal";
import { getMinimumOrderCents, getPaymentInstructions, PAYMENT_INSTRUCTIONS_MAX } from "@/lib/settings";
import { centsToInput } from "@/lib/variants";

export const metadata: Metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  await requireAdmin();
  const [paymentInstructions, minimumCents] = await Promise.all([getPaymentInstructions(), getMinimumOrderCents()]);
  const paypal = paypalConfig();

  return (
    <>
      <h1 className="font-serif text-3xl font-normal tracking-tight">Settings</h1>
      <p className="mt-2 text-sm text-slate-600">What the shop tells buyers on your behalf.</p>

      <section className="mt-8 max-w-2xl rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-sm font-semibold text-slate-900">Smallest order</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          {minimumCents > 0 ? (
            <>
              Buyers cannot place an order whose goods come to less than this. The cart tells them how much more to add,
              and the product pages show the minimum.
            </>
          ) : (
            <>
              <span className="font-semibold text-slate-900">Off.</span> Buyers can order any amount, even a single item.
            </>
          )}{" "}
          Orders already placed are not affected.
        </p>
        <div className="mt-5">
          <MinimumOrderForm value={centsToInput(minimumCents)} />
        </div>
      </section>

      <section className="mt-6 max-w-2xl rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-sm font-semibold text-slate-900">How buyers pay</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          When you set an order to “Confirmed — awaiting payment”, the buyer is emailed the total with shipping and the
          text below. They also see it on the order page until the order is marked paid.
        </p>
        <div className="mt-5">
          <PaymentInstructionsForm value={paymentInstructions} maxLength={PAYMENT_INSTRUCTIONS_MAX} />
        </div>
      </section>

      <section className="mt-6 max-w-2xl rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-sm font-semibold text-slate-900">PayPal</h2>
        {paypal ? (
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            <span className="font-semibold text-slate-900">
              On{paypal.env === "live" ? "" : " — test mode (sandbox): no real money moves"}.
            </span>{" "}
            A confirmed order shows the buyer a “Pay with PayPal” button for its total. When the payment arrives the
            order is marked paid by itself and you are emailed. The text above, if any, is shown under the button as
            another way to pay.
          </p>
        ) : (
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            <span className="font-semibold text-slate-900">Off.</span> Buyers pay as described above. To take payments
            by PayPal, the PayPal API keys have to be added on the server.
          </p>
        )}
      </section>

      <section className="mt-6 max-w-2xl rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-sm font-semibold text-slate-900">Your own visits</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Google Analytics leaves out any browser that has opened this admin section, or that signed in to the shop as
          an admin or with a test account. Open the admin section once on each phone and computer you use, and your own
          clicks stop counting as visitors there.
        </p>
      </section>
    </>
  );
}
