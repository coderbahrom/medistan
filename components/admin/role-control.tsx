"use client";

import { useState, useTransition } from "react";
import { setAdminRole } from "@/app/admin/(panel)/customers/actions";

/**
 * "Make admin" / "Remove admin" for one account, with a second click to
 * confirm — an admin can change prices and see every customer and order.
 */
export function RoleControl({
  userId,
  email,
  isAdmin,
  isSelf,
}: {
  userId: string;
  email: string;
  isAdmin: boolean;
  isSelf: boolean;
}) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (isSelf) return <span className="text-slate-400">you</span>;

  function apply() {
    setError(null);
    startTransition(async () => {
      const result = await setAdminRole(userId, !isAdmin);
      if (result.ok) setConfirming(false);
      else setError(result.message);
    });
  }

  const link = "font-medium underline-offset-4 hover:underline disabled:opacity-50";

  if (!confirming) {
    return (
      <button type="button" onClick={() => setConfirming(true)} className={`${link} text-slate-700 hover:text-slate-900`}>
        {isAdmin ? "Remove admin" : "Make admin"}
      </button>
    );
  }

  return (
    <div className="max-w-[14rem]">
      <p className="text-slate-700">
        {isAdmin
          ? `Remove admin access from ${email}?`
          : `Give ${email} full admin access — prices, orders, customers and making other admins?`}
      </p>
      <div className="mt-1.5 flex gap-3">
        <button type="button" onClick={apply} disabled={pending} className={`${link} ${isAdmin ? "text-red-700" : "text-emerald-700"}`}>
          {pending ? "Saving…" : "Yes, confirm"}
        </button>
        <button type="button" onClick={() => setConfirming(false)} disabled={pending} className={`${link} text-slate-500`}>
          Cancel
        </button>
      </div>
      {error && <p role="alert" className="mt-1.5 text-red-700">{error}</p>}
    </div>
  );
}
