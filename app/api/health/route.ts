import { sql } from "drizzle-orm";
import { getDb } from "@/db";

// Always evaluated per request: this is what the container healthcheck and
// uptime monitoring hit.
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await getDb().execute(sql`select 1`);
    return Response.json({ status: "ok", db: "ok" });
  } catch {
    return Response.json({ status: "error", db: "unreachable" }, { status: 503 });
  }
}
