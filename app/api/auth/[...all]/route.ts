import { toNextJsHandler } from "better-auth/next-js";
import { ACCOUNTS_ENABLED } from "@/lib/accounts";
import { getAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

const off = () => new Response(null, { status: 404 });

export async function GET(request: Request) {
  if (!ACCOUNTS_ENABLED) return off();
  return toNextJsHandler(getAuth()).GET(request);
}

export async function POST(request: Request) {
  if (!ACCOUNTS_ENABLED) return off();
  return toNextJsHandler(getAuth()).POST(request);
}
