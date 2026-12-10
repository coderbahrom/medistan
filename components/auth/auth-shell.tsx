import type { ReactNode } from "react";

/** Centered card used by the register and sign-in pages. */
export function AuthShell({
  title,
  subtitle,
  children,
  footnote,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footnote?: ReactNode;
}) {
  return (
    <section className="bg-linear-to-b from-slate-50/60 to-white px-6 py-14 lg:py-20">
      <div className="mx-auto w-full max-w-md">
        <h1 className="font-serif text-3xl font-normal tracking-tight text-slate-900 lg:text-4xl">
          {title}
        </h1>
        {subtitle && <p className="mt-3 text-sm leading-relaxed text-slate-600">{subtitle}</p>}
        <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
          {children}
        </div>
        {footnote && <div className="mt-6 text-center text-xs text-slate-500">{footnote}</div>}
      </div>
    </section>
  );
}
