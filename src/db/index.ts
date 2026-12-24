import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import * as schema from "@/db/schema";

type DrizzleDb = ReturnType<typeof drizzle<typeof schema>>;

let cachedDb: DrizzleDb | null = null;
let cachedPool: Pool | null = null;

export function isDatabaseConfigured(): boolean {
  const url = process.env.DATABASE_URL?.trim();
  return Boolean(url && url.length > 0);
}

/**
 * Returns a Drizzle client backed by Neon serverless Pool (supports real SQL transactions).
 * Throws a clear configuration error only when actually called without DATABASE_URL.
 */
export function getDb(): DrizzleDb {
  if (cachedDb) return cachedDb;
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not configured. Add it to .env.local or Vercel Environment Variables."
    );
  }
  cachedPool = new Pool({ connectionString });
  cachedDb = drizzle(cachedPool, { schema });
  return cachedDb;
}

export { schema };
