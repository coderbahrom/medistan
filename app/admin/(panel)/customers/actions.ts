"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { requireAdmin } from "@/lib/admin";

export type SetRoleResult = { ok: true } | { ok: false; message: string };

/**
 * Gives an account admin access, or takes it away. An admin can do everything
 * in this section — prices, orders, customers and making further admins — so
 * this is the one place a role changes after the first admin is created with
 * `npm run admin:grant`.
 */
export async function setAdminRole(userId: string, makeAdmin: boolean): Promise<SetRoleResult> {
  const admin = await requireAdmin();
  if (typeof userId !== "string" || !userId) return { ok: false, message: "Unknown account." };

  // Nobody removes their own access: that is how a shop ends up with no admin.
  if (userId === admin.id && !makeAdmin) {
    return { ok: false, message: "You cannot remove your own admin access. Ask another admin." };
  }

  const updated = await getDb()
    .update(users)
    .set({ role: makeAdmin ? "admin" : "dentist" })
    .where(eq(users.id, userId))
    .returning({ id: users.id });
  if (updated.length === 0) return { ok: false, message: "Account not found." };

  revalidatePath("/admin/customers");
  return { ok: true };
}
