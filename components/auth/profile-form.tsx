"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fieldInput, fieldLabel } from "./auth-form";

export interface ProfileFormCopy {
  clinicName: string;
  country: string;
  countryPlaceholder: string;
  phone: string;
  licenseNumber: string;
  licenseDocument: string;
  licenseHint: string;
  submitProfile: string;
  working: string;
  errGeneric: string;
  errRequired: string;
  errFileTooLarge: string;
  errFileType: string;
}

const MAX_BYTES = 5 * 1024 * 1024;

export function ProfileForm({
  t,
  countries,
}: {
  t: ProfileFormCopy;
  countries: { code: string; name: string }[];
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const file = form.get("license");
    if (file instanceof File && file.size > MAX_BYTES) {
      setError(t.errFileTooLarge);
      return;
    }
    setError(null);
    setBusy(true);

    let code = "generic";
    try {
      const response = await fetch("/api/account/profile", { method: "POST", body: form });
      if (response.ok) {
        router.refresh();
        return;
      }
      code = ((await response.json()) as { error?: string }).error ?? code;
    } catch {
      // network failure — fall through to the generic message
    }
    setError(
      code === "required"
        ? t.errRequired
        : code === "too-large"
          ? t.errFileTooLarge
          : code === "bad-type"
            ? t.errFileType
            : t.errGeneric
    );
    setBusy(false);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label htmlFor="clinicName" className={fieldLabel}>{t.clinicName}</label>
        <Input id="clinicName" name="clinicName" required maxLength={200} autoComplete="organization" className={fieldInput} />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="country" className={fieldLabel}>{t.country}</label>
          <select
            id="country"
            name="country"
            required
            defaultValue=""
            autoComplete="country"
            className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <option value="" disabled>{t.countryPlaceholder}</option>
            {countries.map((c) => (
              <option key={c.code} value={c.code}>{c.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="phone" className={fieldLabel}>{t.phone}</label>
          <Input id="phone" name="phone" type="tel" required maxLength={40} autoComplete="tel" dir="ltr" className={fieldInput} />
        </div>
      </div>
      <div>
        <label htmlFor="licenseNumber" className={fieldLabel}>{t.licenseNumber}</label>
        <Input id="licenseNumber" name="licenseNumber" required maxLength={100} dir="ltr" className={fieldInput} />
      </div>
      <div>
        <label htmlFor="license" className={fieldLabel}>{t.licenseDocument}</label>
        <input
          id="license"
          name="license"
          type="file"
          required
          accept="application/pdf,image/jpeg,image/png,image/webp"
          className="block w-full rounded-lg border border-slate-300 bg-white text-sm text-slate-700 file:me-3 file:border-0 file:bg-slate-100 file:px-4 file:py-2.5 file:text-xs file:font-medium file:text-slate-900"
        />
        <p className="mt-1.5 text-[11px] text-slate-500">{t.licenseHint}</p>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className={cn(
          buttonVariants({ size: "lg" }),
          "h-11 rounded-full bg-slate-900 px-6 text-sm text-white hover:bg-slate-800 disabled:opacity-60"
        )}
      >
        {busy ? t.working : t.submitProfile}
      </button>
    </form>
  );
}
