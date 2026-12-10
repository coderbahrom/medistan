import "server-only";
import { notFound, redirect } from "next/navigation";
import { ACCOUNTS_ENABLED } from "@/lib/accounts";
import { getSessionUser } from "@/lib/auth";

/**
 * Gate for everything under /admin — pages and server actions alike. A layout
 * check alone is not enough: layouts are not re-run on every navigation, and
 * a server action can be called without rendering its page at all.
 *
 * Signed-out visitors go to the sign-in page. Signed-in non-admins get a 404,
 * so the admin area is not advertised to ordinary accounts.
 */
export async function requireAdmin() {
  if (!ACCOUNTS_ENABLED) notFound();
  const user = await getSessionUser();
  if (!user) redirect("/en/login");
  if (user.role !== "admin") notFound();
  return user;
}
