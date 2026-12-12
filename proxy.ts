import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { adminOrigin, isAdminHost } from "@/lib/hosts";

const locales = ["en", "ar", "fr", "de", "ru"] as const;
const defaultLocale = "en";

function getLocale(request: NextRequest): string {
  const acceptLang = request.headers.get("accept-language") ?? "";
  for (const part of acceptLang.split(",")) {
    const tag = part.split(";")[0].trim().toLowerCase();
    const lang = tag.split("-")[0];
    if ((locales as readonly string[]).includes(lang)) return lang;
  }
  return defaultLocale;
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isAdminPath = pathname === "/admin" || pathname.startsWith("/admin/");
  const isApi = pathname.startsWith("/api/");

  // When the admin section has a host of its own (see lib/hosts.ts), each
  // host serves only its own half. This is for tidiness and to keep visitors
  // on the right address; the guard that matters is `requireAdmin`.
  const admin = adminOrigin();
  if (admin) {
    if (isAdminHost(request.headers.get("host"))) {
      // Sign-in and the health check are the only API the admin host needs.
      if (isAdminPath || pathname.startsWith("/api/auth/") || pathname === "/api/health") return;
      if (isApi) return new NextResponse(null, { status: 404 });
      // Nothing of the store is served here: any other address leads to
      // the admin section (which asks for a sign-in first).
      return NextResponse.redirect(`${admin}/admin`);
    }
    if (isAdminPath) return NextResponse.redirect(`${admin}${pathname}${search}`);
  }

  // `admin` has no locale prefix — it is English only and has its own root layout.
  if (isAdminPath || isApi) return;

  const hasLocale = locales.some(
    (l) => pathname.startsWith(`/${l}/`) || pathname === `/${l}`
  );

  if (hasLocale) return;

  const locale = getLocale(request);
  request.nextUrl.pathname = `/${locale}${pathname}`;
  return NextResponse.redirect(request.nextUrl);
}

export const config = {
  matcher: [
    // Pages: everything except build output and files with an extension.
    "/((?!_next/static|_next/image|favicon|.*\\..*).*)",
    // Admin pages and the API, whatever their path looks like.
    "/admin/:path*",
    "/api/:path*",
  ],
};
