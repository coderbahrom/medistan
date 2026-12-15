"use client";

import { useEffect } from "react";
import { authClient } from "@/lib/auth-client";
import { markOwnBrowser } from "@/lib/analytics";

/** In the admin section: whoever got this far is one of the shop's own. */
export function OwnBrowserMark({ cookieDomain }: { cookieDomain: string | null }) {
  useEffect(() => {
    markOwnBrowser(cookieDomain);
  }, [cookieDomain]);
  return null;
}

/** In the shop: an admin or a test account that signs in marks the browser too. */
export function OwnVisitsWatch() {
  const { data } = authClient.useSession();
  const user = data?.user as { role?: string; test?: boolean } | undefined;
  const own = user?.role === "admin" || user?.test === true;
  useEffect(() => {
    if (own) markOwnBrowser();
  }, [own]);
  return null;
}
