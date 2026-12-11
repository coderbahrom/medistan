// Makes an existing account an admin:  npm run admin:grant -- someone@example.com
// The account must already be registered. Use this for the first admin; once
// there is one, admins grant and remove the role under /admin/customers.

import "dotenv/config";
import { eq } from "drizzle-orm";
import { getDb, getPool } from "./index";
import { users } from "./schema";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) {
    console.error("Usage: npm run admin:grant -- <email>");
    process.exit(1);
  }
  const updated = await getDb()
    .update(users)
    .set({ role: "admin" })
    .where(eq(users.email, email))
    .returning({ email: users.email });

  console.log(updated.length ? `${email} is now an admin.` : `No account found for ${email}. Register it first.`);
  await getPool().end();
  if (!updated.length) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
