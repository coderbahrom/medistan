"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { dentistProfiles } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";

/**
 * Approve or reject a dentist's profile. Server actions are reachable by
 * anyone who can POST to the page, so the admin check lives here and not only
 * on the page that renders the buttons.
 */
export async function reviewDentist(formData: FormData) {
  const admin = await getSessionUser();
  if (admin?.role !== "admin") throw new Error("Not authorized");

  const userId = String(formData.get("userId") ?? "");
  const decision = formData.get("decision");
  if (!userId || (decision !== "approved" && decision !== "rejected")) {
    throw new Error("Invalid review");
  }
  const note = String(formData.get("note") ?? "").trim().slice(0, 500);

  await getDb()
    .update(dentistProfiles)
    .set({
      status: decision,
      reviewNote: decision === "rejected" && note ? note : null,
      reviewedAt: new Date(),
      reviewedBy: admin.id,
    })
    .where(eq(dentistProfiles.userId, userId));

  revalidatePath("/[lang]/admin/dentists", "page");
}
