import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import { getDictionary, hasLocale } from "@/app/[lang]/dictionaries";
import { getDb, schema } from "@/db";
import { fill } from "@/lib/catalog";
import { renderEmail, sendEmail } from "@/lib/email";
import { adminHost, siteOrigin } from "@/lib/hosts";

function createAuth() {
  const googleClientId = process.env.GOOGLE_CLIENT_ID;
  const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

  // With the admin section on a host of its own, sign-in answers on both
  // hosts and each request is served under the host it came in on: its
  // cookie, its Google redirect address. Any other host gets the store's.
  const admin = adminHost();
  const site = new URL(siteOrigin());

  return betterAuth({
    baseURL: admin
      ? {
          allowedHosts: [site.host, admin],
          fallback: site.origin,
          protocol: site.protocol === "http:" ? "http" : "https",
        }
      : process.env.BETTER_AUTH_URL,
    secret: process.env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(getDb(), {
      provider: "pg",
      schema: {
        user: schema.users,
        session: schema.sessions,
        account: schema.accounts,
        verification: schema.verifications,
      },
    }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      autoSignIn: true,
      // A reset is often the response to a stolen password: sign every
      // existing session out, wherever it is.
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => {
        // `url` carries the page to return to, e.g. …?callbackURL=/ar/reset-password
        const callback = new URL(url).searchParams.get("callbackURL") ?? "";
        const segment = callback.replace(/^https?:\/\/[^/]+/, "").split("/")[1] ?? "";
        const locale = hasLocale(segment) ? segment : "en";
        const t = (await getDictionary(locale)).emails;
        await sendEmail({
          to: user.email,
          subject: t.resetSubject,
          ...renderEmail({
            dir: locale === "ar" ? "rtl" : "ltr",
            greeting: fill(t.greeting, { name: user.name }),
            paragraphs: [t.resetIntro, t.resetIgnore],
            button: { label: t.resetButton, url },
            footer: t.footer,
          }),
        });
      },
    },
    // Google sign-in is on only when both values are set.
    socialProviders:
      googleClientId && googleClientSecret
        ? {
            google: {
              clientId: googleClientId,
              clientSecret: googleClientSecret,
              // Always let the visitor pick the account: clinic computers
              // are shared.
              prompt: "select_account",
            },
          }
        : undefined,
    // Account linking is left at the library's default on purpose: a Google
    // sign-in is NOT attached to an existing password account, because
    // nobody has proved they own that account's email address. Such a
    // visitor is sent back to sign in with their password.
    account: {
      // Google's tokens are not used after sign-in; never keep them readable.
      encryptOAuthTokens: true,
    },
    user: {
      additionalFields: {
        // `input: false` — a sign-up request can never set its own role.
        role: { type: "string", defaultValue: "dentist", input: false },
        // Read in the browser to keep the shop's own trial accounts out of Analytics.
        test: { type: "boolean", defaultValue: false, input: false },
      },
    },
    telemetry: { enabled: false },
    // Must stay last: lets server actions set the session cookie.
    plugins: [nextCookies()],
  });
}

type Auth = ReturnType<typeof createAuth>;
const globalForAuth = globalThis as unknown as { auth?: Auth };

/** Created on first use so `next build` never needs a database. */
export function getAuth(): Auth {
  if (!globalForAuth.auth) globalForAuth.auth = createAuth();
  return globalForAuth.auth;
}

/** The signed-in user for the current request, or null. */
export async function getSessionUser() {
  // Read the request first: that is what tells `next build` this page cannot
  // be made ahead of time, before anything here asks for the database.
  const requestHeaders = await headers();
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  return session?.user ?? null;
}
