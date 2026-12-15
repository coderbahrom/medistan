/**
 * Which host serves what.
 *
 * The store lives on the site's own domain (BETTER_AUTH_URL). The admin
 * section can be given a host of its own with ADMIN_DOMAIN, for example
 * `admin.medistan.co.kr`. Then `/admin` answers only there, the store answers
 * only on its own host, and each host has its own sign-in: the session cookie
 * is bound to the host that set it, so a store session is never an admin one.
 *
 * Without ADMIN_DOMAIN the admin section stays at `/admin` on the site's
 * host, as it is in local development.
 *
 * No `server-only` here: `proxy.ts` reads this too.
 */

/** Public origin of the store, no trailing slash. */
export function siteOrigin(): string {
  return (process.env.BETTER_AUTH_URL ?? "https://medistan.co.kr").replace(/\/$/, "");
}

/** The admin section's own host (lower case, with a port if it has one), or null. */
export function adminHost(): string | null {
  const host = process.env.ADMIN_DOMAIN?.trim().toLowerCase();
  return host ? host : null;
}

/** Origin of the admin host, or null when the admin section shares the store's host. */
export function adminOrigin(): string | null {
  const host = adminHost();
  if (!host) return null;
  // Same scheme as the store: https on the server, http on a developer's machine.
  return `${new URL(siteOrigin()).protocol}//${host}`;
}

/** Whether a request's Host header names the admin host. */
export function isAdminHost(host: string | null | undefined): boolean {
  const admin = adminHost();
  return admin !== null && host?.toLowerCase() === admin;
}

/** Address of a page in the admin section, e.g. `adminUrl("/admin/orders/12")`. */
export function adminUrl(path: string): string {
  return `${adminOrigin() ?? siteOrigin()}${path}`;
}

/**
 * The domain a cookie must name to be read on both the store and the admin
 * host, or null when one host serves both (or the two share no parent).
 */
export function sharedCookieDomain(): string | null {
  const admin = adminHost()?.split(":")[0];
  if (!admin) return null;
  const store = new URL(siteOrigin()).hostname;
  return admin.endsWith(`.${store}`) ? store : null;
}
