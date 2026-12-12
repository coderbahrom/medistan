"use client";

import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

export function SignOutButton({
  lang,
  label,
  redirectTo,
}: {
  lang: string;
  label: string;
  /** Where to land afterwards. Default: the store's sign-in page. */
  redirectTo?: string;
}) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={async () => {
        await authClient.signOut();
        router.push(redirectTo ?? `/${lang}/login`);
        router.refresh();
      }}
      className={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-9 rounded-full border-slate-300 px-4 text-xs")}
    >
      {label}
    </button>
  );
}
