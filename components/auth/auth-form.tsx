"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ClinicFields, fieldInput, fieldLabel, type ClinicFieldsCopy } from "./clinic-fields";
import { saveClinicDetails } from "./profile-form";
import { GoogleButton, type GoogleButtonCopy } from "./google-button";
import { GOOGLE_SIGN_IN } from "@/lib/accounts";
import { hasCheckoutIntent } from "@/components/store/guest-cart";

export interface AuthFormCopy extends ClinicFieldsCopy, GoogleButtonCopy {
  name: string;
  email: string;
  password: string;
  passwordHint: string;
  createAccount: string;
  haveAccount: string;
  signIn: string;
  noAccount: string;
  register: string;
  errGeneric: string;
  errInvalidCredentials: string;
  errEmailTaken: string;
  errPasswordShort: string;
  errInvalidEmail: string;
  forgotPassword: string;
  privacyNote: string;
  privacyLink: string;
}

/** Maps the auth API's error codes onto translated messages. */
function messageFor(code: string | undefined, t: AuthFormCopy): string {
  switch (code) {
    case "INVALID_EMAIL_OR_PASSWORD":
      return t.errInvalidCredentials;
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return t.errEmailTaken;
    case "PASSWORD_TOO_SHORT":
      return t.errPasswordShort;
    case "INVALID_EMAIL":
      return t.errInvalidEmail;
    default:
      return t.errGeneric;
  }
}

export function AuthForm({
  mode,
  lang,
  t,
  countries = [],
}: {
  mode: "register" | "login";
  lang: string;
  t: AuthFormCopy;
  /** Needed for the clinic fields when registering. */
  countries?: { code: string; name: string }[];
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    setError(null);
    setBusy(true);

    const result =
      mode === "register"
        ? await authClient.signUp.email({
            name: String(form.get("name") ?? "").trim(),
            email,
            password,
          })
        : await authClient.signIn.email({ email, password });

    if (result.error) {
      setError(messageFor(result.error.code, t));
      setBusy(false);
      return;
    }
    // The account now exists and is signed in. If saving the clinic details
    // fails, the account page shows the same fields again, so carry on.
    if (mode === "register") {
      await saveClinicDetails(form);
      track("sign_up", { method: "email" });
    }
    // Came here from "Proceed to checkout": go back to the cart, not the account page.
    router.push(`/${lang}/${hasCheckoutIntent() ? "cart" : "account"}`);
    router.refresh();
  }

  return (
    <>
    {GOOGLE_SIGN_IN && <GoogleButton lang={lang} t={t} />}
    <form onSubmit={onSubmit} className="space-y-4" noValidate={false}>
      {mode === "register" && (
        <div>
          <label htmlFor="name" className={fieldLabel}>{t.name}</label>
          <Input id="name" name="name" required maxLength={120} autoComplete="name" className={fieldInput} />
        </div>
      )}
      <div>
        <label htmlFor="email" className={fieldLabel}>{t.email}</label>
        <Input id="email" name="email" type="email" required autoComplete="email" dir="ltr" className={fieldInput} />
      </div>
      <div>
        <label htmlFor="password" className={fieldLabel}>{t.password}</label>
        <Input
          id="password"
          name="password"
          type="password"
          required
          minLength={mode === "register" ? 10 : undefined}
          autoComplete={mode === "register" ? "new-password" : "current-password"}
          dir="ltr"
          className={fieldInput}
        />
        {mode === "register" ? (
          <p className="mt-1.5 text-[11px] text-slate-500">{t.passwordHint}</p>
        ) : (
          <Link
            href={`/${lang}/forgot-password`}
            className="mt-1.5 inline-block text-[11px] text-slate-500 underline-offset-4 hover:text-slate-900 hover:underline"
          >
            {t.forgotPassword}
          </Link>
        )}
      </div>

      {mode === "register" && <ClinicFields t={t} countries={countries} />}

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
          "h-11 w-full rounded-full bg-slate-900 text-sm text-white hover:bg-slate-800 disabled:opacity-60"
        )}
      >
        {busy ? t.working : mode === "register" ? t.createAccount : t.signIn}
      </button>

      {mode === "register" && (
        <p className="text-center text-xs text-slate-500">
          {t.privacyNote}{" "}
          <Link href={`/${lang}/privacy`} className="font-medium text-slate-900 underline-offset-4 hover:underline">
            {t.privacyLink}
          </Link>
        </p>
      )}

      <p className="text-center text-xs text-slate-500">
        {mode === "register" ? t.haveAccount : t.noAccount}{" "}
        <Link
          href={`/${lang}/${mode === "register" ? "login" : "register"}`}
          className="font-medium text-slate-900 underline-offset-4 hover:underline"
        >
          {mode === "register" ? t.signIn : t.register}
        </Link>
      </p>
    </form>
    </>
  );
}
