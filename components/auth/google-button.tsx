"use client";

import { useState, useSyncExternalStore } from "react";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { hasCheckoutIntent } from "@/components/store/guest-cart";

export interface GoogleButtonCopy {
  continueWithGoogle: string;
  or: string;
  working: string;
  errGoogle: string;
  errGoogleExistingAccount: string;
}

// Google sends the visitor back to the sign-in page with ?error=… when the
// sign-in did not complete. Read from the address bar, not useSearchParams,
// so the page itself stays static.
const subscribe = () => () => {};
const readError = () => new URLSearchParams(window.location.search).get("error");
const noError = () => null;

function messageFor(code: string, t: GoogleButtonCopy): string | null {
  // The visitor closed Google's window or pressed Cancel: nothing to report.
  if (code === "access_denied") return null;
  // This email was registered with a password. It is deliberately not merged
  // with the Google account (see lib/auth.ts).
  if (code === "account_not_linked") return t.errGoogleExistingAccount;
  return t.errGoogle;
}

export function GoogleButton({
  lang,
  t,
  callbackURL,
  errorCallbackURL,
}: {
  lang: string;
  t: GoogleButtonCopy;
  /** Where to land after signing in. Default: the account page, or the cart. */
  callbackURL?: string;
  /** Where Google's errors are shown. Default: the store's sign-in page. */
  errorCallbackURL?: string;
}) {
  const returned = useSyncExternalStore(subscribe, readError, noError);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const error = failed ? t.errGoogle : returned ? messageFor(returned, t) : null;

  async function onClick() {
    setBusy(true);
    setFailed(false);
    const result = await authClient.signIn.social({
      provider: "google",
      // Back to the cart when this sign-in was started from "Proceed to
      // checkout". A new account has no clinic details yet; the account page
      // (or the cart, which points there) asks for them before an order.
      callbackURL: callbackURL ?? `/${lang}/${hasCheckoutIntent() ? "cart" : "account"}`,
      errorCallbackURL: errorCallbackURL ?? `/${lang}/login`,
    });
    // On success the browser is already leaving for Google.
    if (result.error) {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={onClick}
        disabled={busy}
        className={cn(
          buttonVariants({ variant: "outline", size: "lg" }),
          "h-11 w-full gap-3 rounded-full border-slate-300 bg-white text-sm text-slate-900 hover:bg-slate-50 disabled:opacity-60"
        )}
      >
        <svg viewBox="0 0 18 18" className="h-[18px] w-[18px]" aria-hidden="true">
          <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z" />
          <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.33-1.58-5.04-3.71H.96v2.33A9 9 0 0 0 9 18z" />
          <path fill="#FBBC05" d="M3.96 10.71A5.41 5.41 0 0 1 3.68 9c0-.6.1-1.17.28-1.71V4.96H.96A9 9 0 0 0 0 9c0 1.45.35 2.83.96 4.04l3-2.33z" />
          <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.96l3 2.33C4.67 5.16 6.66 3.58 9 3.58z" />
        </svg>
        {busy ? t.working : t.continueWithGoogle}
      </button>

      {error && (
        <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </p>
      )}

      <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-[0.18em] text-slate-400" aria-hidden="true">
        <span className="h-px flex-1 bg-slate-200" />
        {t.or}
        <span className="h-px flex-1 bg-slate-200" />
      </div>
    </div>
  );
}
