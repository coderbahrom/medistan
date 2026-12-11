/**
 * Accounts (registration, sign-in, clinic details) need a database. They stay
 * switched off until the site runs on a host that has one: every account
 * route answers 404 and the navbar keeps its old link. Set NEXT_PUBLIC_ACCOUNTS_ENABLED=true at build time to turn
 * them on.
 */
export const ACCOUNTS_ENABLED =
  process.env.NEXT_PUBLIC_ACCOUNTS_ENABLED === "true";

/**
 * "Continue with Google" on the sign-in and register pages. On the server
 * this follows from GOOGLE_CLIENT_ID being set (see docker-compose.prod.yml);
 * the pages are built ahead of time, so they learn it as a build-time flag.
 */
export const GOOGLE_SIGN_IN =
  ACCOUNTS_ENABLED && process.env.NEXT_PUBLIC_GOOGLE_SIGN_IN === "true";
