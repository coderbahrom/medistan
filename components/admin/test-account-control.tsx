"use client";

import { useState, useTransition } from "react";
import { setTestAccount } from "@/app/admin/(panel)/customers/actions";

/** "Mark as test" / "Not a test" for one account. Easy to undo, so one click. */
export function TestAccountControl({ userId, isTest }: { userId: string; isTest: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function apply() {
    setError(null);
    startTransition(async () => {
      const result = await setTestAccount(userId, !isTest);
      if (!result.ok) setError(result.message);
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={apply}
        disabled={pending}
        className="font-medium text-slate-700 underline-offset-4 hover:text-slate-900 hover:underline disabled:opacity-50"
      >
        {pending ? "Saving…" : isTest ? "Not a test account" : "Mark as test account"}
      </button>
      {error && <p role="alert" className="mt-1.5 text-red-700">{error}</p>}
    </>
  );
}
