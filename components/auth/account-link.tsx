"use client";

import Link from "next/link";
import { authClient } from "@/lib/auth-client";

/**
 * Navbar entry: "Sign in" for visitors, "Account" once signed in. The session
 * is read in the browser so the pages around it can stay statically rendered.
 */
export function AccountLink({
  lang,
  signInLabel,
  accountLabel,
  className,
}: {
  lang: string;
  signInLabel: string;
  accountLabel: string;
  className?: string;
}) {
  const { data } = authClient.useSession();
  return (
    <Link href={`/${lang}/${data ? "account" : "login"}`} className={className}>
      {data ? accountLabel : signInLabel}
    </Link>
  );
}

/** Navbar entry to a buyer's orders. Visitors have none, so it shows only once signed in. */
export function OrdersLink({ lang, label, className }: { lang: string; label: string; className?: string }) {
  const { data } = authClient.useSession();
  if (!data) return null;
  return (
    <Link href={`/${lang}/account/orders`} className={className}>
      {label}
    </Link>
  );
}
