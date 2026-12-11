"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { ClinicFields, type ClinicFieldsCopy, type ClinicValues } from "./clinic-fields";
import { hasCheckoutIntent } from "@/components/store/guest-cart";

export interface ProfileFormCopy extends ClinicFieldsCopy {
  saveDetails: string;
  saved: string;
  working: string;
  errGeneric: string;
  errRequired: string;
}

/** Sends the clinic fields of `form` to the profile endpoint. */
export async function saveClinicDetails(form: FormData): Promise<"ok" | "required" | "generic"> {
  try {
    const response = await fetch("/api/account/profile", { method: "POST", body: form });
    if (response.ok) return "ok";
    const { error } = (await response.json()) as { error?: string };
    return error === "required" ? "required" : "generic";
  } catch {
    return "generic";
  }
}

export function ProfileForm({
  t,
  lang,
  countries,
  defaults,
}: {
  t: ProfileFormCopy;
  lang: string;
  countries: { code: string; name: string }[];
  defaults: ClinicValues | null;
}) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "busy" | "saved" | "required" | "generic">("idle");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState("busy");
    const result = await saveClinicDetails(new FormData(event.currentTarget));
    setState(result === "ok" ? "saved" : result);
    if (result !== "ok") return;
    // Clinic details were the last thing missing for an order already in the cart.
    if (hasCheckoutIntent()) router.push(`/${lang}/cart`);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <ClinicFields t={t} countries={countries} defaults={defaults} />

      {(state === "required" || state === "generic") && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {state === "required" ? t.errRequired : t.errGeneric}
        </p>
      )}
      {state === "saved" && (
        <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          {t.saved}
        </p>
      )}

      <button
        type="submit"
        disabled={state === "busy"}
        className={cn(
          buttonVariants({ size: "lg" }),
          "h-11 rounded-full bg-slate-900 px-6 text-sm text-white hover:bg-slate-800 disabled:opacity-60"
        )}
      >
        {state === "busy" ? t.working : t.saveDetails}
      </button>
    </form>
  );
}
