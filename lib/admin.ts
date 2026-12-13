import "server-only";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { ACCOUNTS_ENABLED } from "@/lib/accounts";
import { getSessionUser } from "@/lib/auth";
import { adminHost, isAdminHost } from "@/lib/hosts";

/**
 * When the admin section has a host of its own, nothing of it answers on any
 * other host — whatever path was asked for and whoever is signed in there.
 */
export async function requireAdminHost() {
  if (!ACCOUNTS_ENABLED) notFound();
  const host = (await headers()).get("host");
  if (adminHost() && !isAdminHost(host)) notFound();
}

/**
 * Gate for everything under /admin — pages and server actions alike. A layout
 * check alone is not enough: layouts are not re-run on every navigation, and
 * a server action can be called without rendering its page at all.
 *
 * Signed-out visitors go to the admin sign-in page. Signed-in non-admins get
 * a 404, so the admin area is not advertised to ordinary accounts.
 */
export async function requireAdmin() {
  await requireAdminHost();
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  if (user.role !== "admin") notFound();
  return user;
}
