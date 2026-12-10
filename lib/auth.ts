import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import { getDictionary, hasLocale } from "@/app/[lang]/dictionaries";
import { getDb, schema } from "@/db";
import { fill } from "@/lib/catalog";
import { renderEmail, sendEmail } from "@/lib/email";

function createAuth() {
  return betterAuth({
    baseURL: process.env.BETTER_AUTH_URL,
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
    user: {
      additionalFields: {
        // `input: false` — a sign-up request can never set its own role.
        role: { type: "string", defaultValue: "dentist", input: false },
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
  const session = await getAuth().api.getSession({ headers: await headers() });
  return session?.user ?? null;
}
