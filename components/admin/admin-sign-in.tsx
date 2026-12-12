"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fieldInput, fieldLabel } from "@/components/auth/clinic-fields";
import { GoogleButton } from "@/components/auth/google-button";

// The admin section is English only.
const GOOGLE_COPY = {
  continueWithGoogle: "Continue with Google",
  or: "or",
  working: "Please wait…",
  errGoogle: "Google sign-in did not complete. Please try again.",
  errGoogleExistingAccount:
    "This email is registered with a password. Sign in with the password instead.",
};

/**
 * Sign-in for the admin section. It signs in on the host it is shown on, so
 * on the admin host this is a session of its own, separate from the store's.
 */
export function AdminSignIn({
  google,
  forgotPasswordUrl,
}: {
  google: boolean;
  /** The reset page lives on the store. */
  forgotPasswordUrl: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError(null);
    setBusy(true);
    const result = await authClient.signIn.email({
      email: String(form.get("email") ?? "").trim(),
      password: String(form.get("password") ?? ""),
    });
    if (result.error) {
      setError(
        result.error.code === "INVALID_EMAIL_OR_PASSWORD"
          ? "Wrong email or password."
          : "Could not sign in. Please try again."
      );
      setBusy(false);
      return;
    }
    // The page decides what comes next: the panel for an admin, a note for
    // anyone else.
    router.push("/admin");
    router.refresh();
  }

  return (
    <>
      {google && (
        <GoogleButton lang="en" t={GOOGLE_COPY} callbackURL="/admin" errorCallbackURL="/admin/login" />
      )}
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label htmlFor="email" className={fieldLabel}>Email</label>
          <Input id="email" name="email" type="email" required autoComplete="email" dir="ltr" className={fieldInput} />
        </div>
        <div>
          <label htmlFor="password" className={fieldLabel}>Password</label>
          <Input
            id="password"
            name="password"
            type="password"
            required
            autoComplete="current-password"
            dir="ltr"
            className={fieldInput}
          />
          <a
            href={forgotPasswordUrl}
            className="mt-1.5 inline-block text-[11px] text-slate-500 underline-offset-4 hover:text-slate-900 hover:underline"
          >
            Forgot your password?
          </a>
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
            "h-11 w-full rounded-full bg-slate-900 text-sm text-white hover:bg-slate-800 disabled:opacity-60"
          )}
        >
          {busy ? "Please wait…" : "Sign in"}
        </button>
      </form>
    </>
  );
}
