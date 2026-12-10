import "server-only";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { dentistProfiles } from "@/db/schema";

/** The buyer's clinic details, or null if they have not been filled in yet. */
export async function getClinicProfile(userId: string) {
  const [profile] = await getDb()
    .select({
      clinicName: dentistProfiles.clinicName,
      country: dentistProfiles.country,
      phone: dentistProfiles.phone,
      licenseNumber: dentistProfiles.licenseNumber,
    })
    .from(dentistProfiles)
    .where(eq(dentistProfiles.userId, userId));
  return profile ?? null;
}

export type ClinicProfile = NonNullable<Awaited<ReturnType<typeof getClinicProfile>>>;
