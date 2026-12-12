"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import {
  CONSENT_EVENT,
  consentRequiredHere,
  readChoice,
  saveChoice,
  type ConsentChoice,
} from "@/lib/consent";

export type ConsentT = {
  label: string;
  message: string;
  accept: string;
  decline: string;
  settings: string;
};

// Set when the visitor reopens the banner from "Cookie settings".
let reopened = false;

function subscribe(onChange: () => void) {
  window.addEventListener(CONSENT_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CONSENT_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

// Asked once, and only where consent is required. Elsewhere it appears only
// when the visitor opens it.
const isOpen = () => reopened || (readChoice() === null && consentRequiredHere());
const closedOnServer = () => false;

function choose(choice: ConsentChoice) {
  saveChoice(choice);
  reopened = false;
  window.dispatchEvent(new Event(CONSENT_EVENT));
}

export function ConsentBanner({
  t,
  privacy,
}: {
  t: ConsentT;
  /** Where the policy behind the question can be read. */
  privacy: { href: string; label: string };
}) {
  const open = useSyncExternalStore(subscribe, isOpen, closedOnServer);
  if (!open) return null;

  // Both buttons are the same size: declining is as easy as accepting.
  const button = "h-10 flex-1 rounded-full px-5 text-sm font-medium transition-colors";

  return (
    <section
      aria-label={t.label}
      className="fixed bottom-20 start-4 end-4 z-[60] rounded-2xl border border-slate-200 bg-white p-5 shadow-xl shadow-slate-900/10 sm:bottom-6 sm:start-6 sm:end-auto sm:max-w-sm"
    >
      <p className="text-sm leading-relaxed text-slate-700">
        {t.message}{" "}
        <Link href={privacy.href} className="font-medium text-slate-900 underline underline-offset-4 hover:text-slate-700">
          {privacy.label}
        </Link>
      </p>
      <div className="mt-4 flex gap-3">
        <button
          type="button"
          onClick={() => choose("denied")}
          className={`${button} border border-slate-300 text-slate-900 hover:bg-slate-50`}
        >
          {t.decline}
        </button>
        <button
          type="button"
          onClick={() => choose("granted")}
          className={`${button} bg-slate-900 text-white hover:bg-slate-800`}
        >
          {t.accept}
        </button>
      </div>
    </section>
  );
}

/** Footer link that brings the banner back so the choice can be changed. */
export function ConsentSettingsLink({ label, className }: { label: string; className?: string }) {
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        reopened = true;
        window.dispatchEvent(new Event(CONSENT_EVENT));
      }}
    >
      {label}
    </button>
  );
}
