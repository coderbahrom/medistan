import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

// One pool per process. In development Next re-evaluates modules on every hot
// reload, so the pool is parked on globalThis to avoid leaking connections.
const globalForDb = globalThis as unknown as { pgPool?: Pool };

function createPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env and run `npm run db:up`."
    );
  }
  return new Pool({ connectionString, max: 10 });
}

/** Lazily created so `next build` never needs a database. */
export function getPool(): Pool {
  if (!globalForDb.pgPool) globalForDb.pgPool = createPool();
  return globalForDb.pgPool;
}

export function getDb() {
  return drizzle(getPool(), { schema });
}

export { schema };
