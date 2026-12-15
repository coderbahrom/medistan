import { AdminNav } from "@/components/admin/admin-nav";
import { BrandMark } from "@/components/brand-mark";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { requireAdmin } from "@/lib/admin";
import { OwnBrowserMark } from "@/components/own-visits";
import { sharedCookieDomain, siteOrigin } from "@/lib/hosts";
import { countPendingOrders } from "@/lib/orders";

// Everything behind the sign-in: the sidebar and the pages. The sign-in page
// sits beside this group, outside the guard.
export default async function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const pendingOrders = await countPendingOrders();

  return (
    <div className="mx-auto flex max-w-7xl flex-col lg:flex-row">
      <OwnBrowserMark cookieDomain={sharedCookieDomain()} />
      <aside className="border-b border-slate-200 bg-white px-4 py-4 lg:min-h-screen lg:w-60 lg:shrink-0 lg:border-b-0 lg:border-e lg:px-5 lg:py-6">
        <div className="mb-4 flex items-center justify-between lg:mb-8 lg:block">
          <div className="flex items-center gap-2.5">
            <BrandMark className="h-8 w-auto text-brand" />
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
            <SignOutButton lang="en" label="Sign out" redirectTo="/admin/login" />
            <a href={`${siteOrigin()}/en`} className="text-xs font-medium text-slate-600 underline-offset-4 hover:text-slate-900 hover:underline">
              View site
            </a>
          </div>
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-5 py-8 lg:px-10 lg:py-10">{children}</main>
    </div>
  );
}
