"use client";

import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

export function SignOutButton({ lang, label }: { lang: string; label: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={async () => {
        await authClient.signOut();
        router.push(`/${lang}/login`);
        router.refresh();
      }}
      className={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-9 rounded-full border-slate-300 px-4 text-xs")}
    >
      {label}
    </button>
  );
}
