import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminSignIn } from "@/components/admin/admin-sign-in";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { BrandMark } from "@/components/brand-mark";
import { GOOGLE_SIGN_IN } from "@/lib/accounts";
import { requireAdminHost } from "@/lib/admin";
import { getSessionUser } from "@/lib/auth";
import { siteOrigin } from "@/lib/hosts";

export const metadata: Metadata = { title: "Sign in" };

export default async function AdminLoginPage() {
  await requireAdminHost();
  const user = await getSessionUser();
  if (user?.role === "admin") redirect("/admin");

  return (
    <main className="flex min-h-screen items-center justify-center px-5 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center justify-center gap-2.5">
          <BrandMark className="h-9 w-auto text-brand" />
          <div className="leading-tight">
            <div className="text-sm font-semibold tracking-tight">Medistan</div>
            <div className="text-[10px] font-medium uppercase tracking-[0.18em] text-slate-500">Admin</div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          {user ? (
            // Signed in, but not as an admin: say so instead of a bare 404,
            // and offer the way out.
            <div className="space-y-4 text-center">
              <h1 className="text-lg font-semibold tracking-tight">Not an admin account</h1>
              <p className="text-sm text-slate-600">
                <span className="font-medium text-slate-900" dir="ltr">{user.email}</span> does not have access
                to the admin section. Sign out and sign in with an admin account.
              </p>
              <div className="flex justify-center">
                <SignOutButton lang="en" label="Sign out" redirectTo="/admin/login" />
              </div>
            </div>
          ) : (
            <>
              <h1 className="mb-5 text-center text-lg font-semibold tracking-tight">Sign in to the admin section</h1>
              <AdminSignIn google={GOOGLE_SIGN_IN} forgotPasswordUrl={`${siteOrigin()}/en/forgot-password`} />
            </>
          )}
        </div>

        <p className="mt-5 text-center text-xs text-slate-500">
          <a href={`${siteOrigin()}/en`} className="underline-offset-4 hover:text-slate-900 hover:underline">
            Back to the site
          </a>
        </p>
      </div>
    </main>
  );
}
