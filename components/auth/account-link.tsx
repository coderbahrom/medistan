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
