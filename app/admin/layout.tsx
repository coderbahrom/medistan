import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Link from "next/link";
import "../globals.css";
import { AdminNav } from "@/components/admin/admin-nav";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { requireAdmin } from "@/lib/admin";
import { countPendingOrders } from "@/lib/orders";

// The admin area is its own root layout: English only, no locale prefix, and
// nothing from the public site's chrome.
const sans = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Medistan admin" },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const pendingOrders = await countPendingOrders();

  return (
    <html lang="en" className={sans.variable}>
      <body className="min-h-screen bg-slate-50 font-sans text-slate-900 antialiased">
        <div className="mx-auto flex max-w-7xl flex-col lg:flex-row">
          <aside className="border-b border-slate-200 bg-white px-4 py-4 lg:min-h-screen lg:w-60 lg:shrink-0 lg:border-b-0 lg:border-e lg:px-5 lg:py-6">
            <div className="mb-4 flex items-center justify-between lg:mb-8 lg:block">
              <div className="flex items-center gap-2.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-sm bg-slate-900">
                  <div className="h-3 w-3 rounded-[2px] bg-white" />
                </div>
                <div className="leading-tight">
                  <div className="text-sm font-semibold tracking-tight">Medistan</div>
                  <div className="text-[10px] font-medium uppercase tracking-[0.18em] text-slate-500">Admin</div>
                </div>
              </div>
            </div>
            <AdminNav pendingOrders={pendingOrders} />
            <div className="mt-4 border-t border-slate-100 pt-4 lg:mt-8">
              <div className="truncate text-xs text-slate-500" title={admin.email}>{admin.email}</div>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <SignOutButton lang="en" label="Sign out" />
                <Link href="/en" className="text-xs font-medium text-slate-600 underline-offset-4 hover:text-slate-900 hover:underline">
                  View site
                </Link>
              </div>
            </div>
          </aside>
          <main className="min-w-0 flex-1 px-5 py-8 lg:px-10 lg:py-10">{children}</main>
        </div>
      </body>
    </html>
  );
}
