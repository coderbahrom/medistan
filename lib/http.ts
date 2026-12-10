/**
 * Guards cookie-authenticated POST/DELETE endpoints against cross-site
 * requests. The session cookie is SameSite=Lax, which already keeps it off
 * cross-site posts; checking Origin as well costs nothing. The expected origin
 * is the configured public URL — behind a reverse proxy the Host header is not
 * a reliable stand-in for it.
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const publicUrl = process.env.BETTER_AUTH_URL;
  if (publicUrl) return origin === new URL(publicUrl).origin;
  return new URL(origin).host === request.headers.get("host");
}

export const json = (body: unknown, status = 200) => Response.json(body, { status });
