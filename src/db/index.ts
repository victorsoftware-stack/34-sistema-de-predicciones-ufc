import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-serverless";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { Pool as PgPool } from "pg";
import * as schema from "./schema";

type NeonDb = ReturnType<typeof drizzleNeon<typeof schema>>;
type PgDb = ReturnType<typeof drizzlePg<typeof schema>>;
export type AppDatabase = NeonDb | PgDb;

let _db: AppDatabase | null = null;

function isNeonUrl(url: string): boolean {
  return url.includes("neon.tech") || url.includes("neon-");
}

/**
 * Lazy DB initialization (build-time safe on Vercel, no Proxy wrappers).
 * Uses @neondatabase/serverless Pool on Neon (supports full SQL transactions)
 * and standard node-postgres Pool for local/CI isolated PostgreSQL tests.
 */
export function getDb(): AppDatabase {
  if (_db) return _db;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL environment variable is not configured.");
  }

  if (isNeonUrl(connectionString)) {
    // Enable WebSocket fetch/pool compatibility in Node 22+ & Vercel Fluid Compute
    if (typeof WebSocket !== "undefined") {
      neonConfig.webSocketConstructor = WebSocket;
    }
    const pool = new Pool({ connectionString });
    _db = drizzleNeon(pool, { schema });
  } else {
    const pool = new PgPool({ connectionString });
    _db = drizzlePg(pool, { schema });
  }

  return _db;
}

export function resetDbForTests(): void {
  _db = null;
}

export { schema };
