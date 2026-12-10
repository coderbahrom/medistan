import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { dentistProfiles } from "@/db/schema";
import { ACCOUNTS_ENABLED } from "@/lib/accounts";
import { getSessionUser } from "@/lib/auth";
import { readLicenseFile } from "@/lib/uploads";

export const dynamic = "force-dynamic";

/** A dentist's licence document — admins only. Everyone else gets a 404. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ userId: string }> }
) {
  const notFound = new Response(null, { status: 404 });
  if (!ACCOUNTS_ENABLED) return notFound;

  const user = await getSessionUser();
  if (user?.role !== "admin") return notFound;

  const { userId } = await params;
  const [profile] = await getDb()
    .select({ key: dentistProfiles.licenseFileKey, mime: dentistProfiles.licenseMime })
    .from(dentistProfiles)
    .where(eq(dentistProfiles.userId, userId));
  if (!profile) return notFound;

  const bytes = await readLicenseFile(profile.key);
  if (!bytes) return notFound;

  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": profile.mime,
      "Content-Disposition": "inline",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
