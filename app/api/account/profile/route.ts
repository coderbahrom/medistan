import { getDb } from "@/db";
import { dentistProfiles } from "@/db/schema";
import { ACCOUNTS_ENABLED } from "@/lib/accounts";
import { getSessionUser } from "@/lib/auth";
import { isCountryCode } from "@/lib/countries";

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

/** Save or update the signed-in buyer's clinic details. */
export async function POST(request: Request) {
  if (!ACCOUNTS_ENABLED) return new Response(null, { status: 404 });
  if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);

  const user = await getSessionUser();
  if (!user) return json({ error: "unauthorized" }, 401);

  const form = await request.formData();
  const clinicName = field(form, "clinicName", 200);
  const country = field(form, "country", 2);
  const phone = field(form, "phone", 40);
  const licenseNumber = field(form, "licenseNumber", 100);
  // The declaration is the only gate on buying, so it is required every time.
  const confirmed = form.get("confirmProfessional") === "on";
  if (!clinicName || !country || !isCountryCode(country) || !phone || !confirmed) {
    return json({ error: "required" }, 400);
  }

  const values = { clinicName, country, phone, licenseNumber };
  await getDb()
    .insert(dentistProfiles)
    .values({ userId: user.id, ...values })
    // Keeps the original professional_confirmed_at.
    .onConflictDoUpdate({ target: dentistProfiles.userId, set: values });

  return json({ status: "saved" }, 200);
}
