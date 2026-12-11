import type { Metadata } from "next";
import { PaymentInstructionsForm } from "@/components/admin/payment-instructions-form";
import { requireAdmin } from "@/lib/admin";
import { getPaymentInstructions, PAYMENT_INSTRUCTIONS_MAX } from "@/lib/settings";

export const metadata: Metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  await requireAdmin();
  const paymentInstructions = await getPaymentInstructions();

  return (
    <>
      <h1 className="font-serif text-3xl font-normal tracking-tight">Settings</h1>
      <p className="mt-2 text-sm text-slate-600">What the shop tells buyers on your behalf.</p>

      <section className="mt-8 max-w-2xl rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-sm font-semibold text-slate-900">How buyers pay</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          When you set an order to “Confirmed — awaiting payment”, the buyer is emailed the total with shipping and the
          text below. They also see it on the order page until the order is marked paid.
        </p>
        <div className="mt-5">
          <PaymentInstructionsForm value={paymentInstructions} maxLength={PAYMENT_INSTRUCTIONS_MAX} />
        </div>
      </section>
    </>
  );
}
