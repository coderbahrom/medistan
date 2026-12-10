import { Input } from "@/components/ui/input";

export const fieldLabel = "mb-1.5 block text-xs font-medium text-slate-700";
export const fieldInput = "h-11 rounded-lg border-slate-300 bg-white px-3 text-sm";

export interface ClinicFieldsCopy {
  clinicName: string;
  country: string;
  countryPlaceholder: string;
  phone: string;
  licenseNumber: string;
  confirmProfessional: string;
}

export interface ClinicValues {
  clinicName: string;
  country: string;
  phone: string;
  licenseNumber: string | null;
}

/** Clinic inputs shared by the registration form and the account page. */
export function ClinicFields({
  t,
  countries,
  defaults,
}: {
  t: ClinicFieldsCopy;
  countries: { code: string; name: string }[];
  defaults?: ClinicValues | null;
}) {
  return (
    <>
      <div>
        <label htmlFor="clinicName" className={fieldLabel}>{t.clinicName}</label>
        <Input id="clinicName" name="clinicName" required maxLength={200} autoComplete="organization" defaultValue={defaults?.clinicName} className={fieldInput} />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="country" className={fieldLabel}>{t.country}</label>
          <select
            id="country"
            name="country"
            required
            defaultValue={defaults?.country ?? ""}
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
          <Input id="phone" name="phone" type="tel" required maxLength={40} autoComplete="tel" dir="ltr" defaultValue={defaults?.phone} className={fieldInput} />
        </div>
      </div>
      <div>
        <label htmlFor="licenseNumber" className={fieldLabel}>{t.licenseNumber}</label>
        <Input id="licenseNumber" name="licenseNumber" maxLength={100} dir="ltr" defaultValue={defaults?.licenseNumber ?? undefined} className={fieldInput} />
      </div>
      <label className="flex items-start gap-2.5 text-xs leading-relaxed text-slate-700">
        <input
          type="checkbox"
          name="confirmProfessional"
          required
          defaultChecked={Boolean(defaults)}
          className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-slate-900"
        />
        <span>{t.confirmProfessional}</span>
      </label>
    </>
  );
}
