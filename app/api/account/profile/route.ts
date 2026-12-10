import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { dentistProfiles } from "@/db/schema";
import { ACCOUNTS_ENABLED } from "@/lib/accounts";
import { getSessionUser } from "@/lib/auth";
import { isCountryCode } from "@/lib/countries";
import { deleteLicenseFile, saveLicenseFile } from "@/lib/uploads";

export const dynamic = "force-dynamic";

const json = (body: unknown, status: number) => Response.json(body, { status });

function field(form: FormData, name: string, max: number): string | null {
  const value = form.get(name);
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= max ? trimmed : null;
}

/**
 * The session cookie is SameSite=Lax, which already keeps it off cross-site
 * POSTs; checking Origin as well costs nothing. The expected origin is the
 * configured public URL — behind a reverse proxy the Host header is not a
 * reliable stand-in for it.
 */
function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const publicUrl = process.env.BETTER_AUTH_URL;
  if (publicUrl) return origin === new URL(publicUrl).origin;
  return new URL(origin).host === request.headers.get("host");
}

/** Submit (or, after a rejection, resubmit) the professional profile. */
export async function POST(request: Request) {
  if (!ACCOUNTS_ENABLED) return new Response(null, { status: 404 });

  if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);

  const user = await getSessionUser();
  if (!user) return json({ error: "unauthorized" }, 401);

  const db = getDb();
  const [existing] = await db
    .select({ status: dentistProfiles.status, fileKey: dentistProfiles.licenseFileKey })
    .from(dentistProfiles)
    .where(eq(dentistProfiles.userId, user.id));
  // Only a rejected profile may be sent again.
  if (existing && existing.status !== "rejected") {
    return json({ error: "already-submitted" }, 409);
  }

  const form = await request.formData();
  const clinicName = field(form, "clinicName", 200);
  const country = field(form, "country", 2);
  const phone = field(form, "phone", 40);
  const licenseNumber = field(form, "licenseNumber", 100);
  const file = form.get("license");
  if (
    !clinicName ||
    !country ||
    !isCountryCode(country) ||
    !phone ||
    !licenseNumber ||
    !(file instanceof File)
  ) {
    return json({ error: "required" }, 400);
  }

  const saved = await saveLicenseFile(file);
  if ("error" in saved) return json({ error: saved.error }, 400);

  const values = {
    clinicName,
    country,
    phone,
    licenseNumber,
    licenseFileKey: saved.key,
    licenseFileName: file.name.slice(0, 200),
    licenseMime: saved.mime,
    status: "pending" as const,
    reviewNote: null,
    reviewedAt: null,
    reviewedBy: null,
  };
  await db
    .insert(dentistProfiles)
    .values({ userId: user.id, ...values })
    .onConflictDoUpdate({ target: dentistProfiles.userId, set: values });

  // A resubmission replaces the document; do not keep the old copy around.
  if (existing) await deleteLicenseFile(existing.fileKey);

  return json({ status: "pending" }, 201);
}
