"use client";

import { useState } from "react";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fieldInput, fieldLabel } from "./clinic-fields";

const submit = cn(
  buttonVariants({ size: "lg" }),
  "h-11 w-full rounded-full bg-slate-900 text-sm text-white hover:bg-slate-800 disabled:opacity-60"
);
const notice = "rounded-lg border px-3 py-2 text-xs";

export interface ForgotCopy {
  email: string;
  sendResetLink: string;
  resetSent: string;
  working: string;
  backToSignIn: string;
  errGeneric: string;
}

/** Asks for a reset link. The answer is the same whether or not the account exists. */
export function ForgotPasswordForm({ lang, t }: { lang: string; t: ForgotCopy }) {
  const [state, setState] = useState<"idle" | "busy" | "sent" | "error">("idle");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email") ?? "").trim();
    setState("busy");
    const result = await authClient.requestPasswordReset({
      email,
      redirectTo: `/${lang}/reset-password`,
    });
    // Too many attempts is worth telling; anything else looks the same as success.
    setState(result.error?.status === 429 ? "error" : "sent");
  }

  if (state === "sent") {
    return (
      <div className="space-y-4">
        <p role="status" className={cn(notice, "border-emerald-200 bg-emerald-50 text-emerald-800")}>{t.resetSent}</p>
        <Link href={`/${lang}/login`} className="block text-center text-xs font-medium text-slate-900 underline-offset-4 hover:underline">
          {t.backToSignIn}
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label htmlFor="email" className={fieldLabel}>{t.email}</label>
        <Input id="email" name="email" type="email" required autoComplete="email" dir="ltr" className={fieldInput} />
      </div>
      {state === "error" && (
        <p role="alert" className={cn(notice, "border-red-200 bg-red-50 text-red-700")}>{t.errGeneric}</p>
      )}
      <button type="submit" disabled={state === "busy"} className={submit}>
        {state === "busy" ? t.working : t.sendResetLink}
      </button>
      <Link href={`/${lang}/login`} className="block text-center text-xs text-slate-500 underline-offset-4 hover:text-slate-900 hover:underline">
        {t.backToSignIn}
      </Link>
    </form>
  );
}

export interface ResetCopy {
  newPassword: string;
  passwordHint: string;
  savePassword: string;
  resetDone: string;
  resetInvalid: string;
  working: string;
  signIn: string;
  forgotPassword: string;
  errPasswordShort: string;
}

/** Sets a new password using the token from the emailed link. */
export function ResetPasswordForm({ lang, token, t }: { lang: string; token: string | null; t: ResetCopy }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "invalid" | "short">(token ? "idle" : "invalid");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;
    const newPassword = String(new FormData(event.currentTarget).get("password") ?? "");
    setState("busy");
    const result = await authClient.resetPassword({ newPassword, token });
    if (!result.error) setState("done");
    else setState(result.error.code === "PASSWORD_TOO_SHORT" ? "short" : "invalid");
  }

  if (state === "done") {
    return (
      <div className="space-y-4">
        <p role="status" className={cn(notice, "border-emerald-200 bg-emerald-50 text-emerald-800")}>{t.resetDone}</p>
        <Link href={`/${lang}/login`} className={submit}>{t.signIn}</Link>
      </div>
    );
  }

  if (state === "invalid") {
    return (
      <div className="space-y-4">
        <p role="alert" className={cn(notice, "border-red-200 bg-red-50 text-red-700")}>{t.resetInvalid}</p>
        <Link href={`/${lang}/forgot-password`} className={submit}>{t.forgotPassword}</Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label htmlFor="password" className={fieldLabel}>{t.newPassword}</label>
        <Input id="password" name="password" type="password" required minLength={10} autoComplete="new-password" dir="ltr" className={fieldInput} />
        <p className="mt-1.5 text-[11px] text-slate-500">{t.passwordHint}</p>
      </div>
      {state === "short" && (
        <p role="alert" className={cn(notice, "border-red-200 bg-red-50 text-red-700")}>{t.errPasswordShort}</p>
      )}
      <button type="submit" disabled={state === "busy"} className={submit}>
        {state === "busy" ? t.working : t.savePassword}
      </button>
    </form>
  );
}
