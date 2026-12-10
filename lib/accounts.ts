/**
 * Accounts (registration, sign-in, clinic details) need a database. They stay
 * switched off until the site runs on a host that has one: every account
 * route answers 404 and the navbar keeps its old link. Set NEXT_PUBLIC_ACCOUNTS_ENABLED=true at build time to turn
 * them on.
 */
export const ACCOUNTS_ENABLED =
  process.env.NEXT_PUBLIC_ACCOUNTS_ENABLED === "true";
