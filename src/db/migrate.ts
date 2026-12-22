import "dotenv/config";
import { migrate as migrateNeon } from "drizzle-orm/neon-serverless/migrator";
import { migrate as migratePg } from "drizzle-orm/node-postgres/migrator";
import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-serverless";
import { Pool as PgPool } from "pg";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";

async function runMigrations() {
  const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DIRECT_URL or DATABASE_URL is required to run migrations.");
  }

  console.log("🚀 Running Drizzle migrations...");

  if (connectionString.includes("neon.tech") || connectionString.includes("neon-")) {
    if (typeof WebSocket !== "undefined") {
      neonConfig.webSocketConstructor = WebSocket;
    }
    const pool = new Pool({ connectionString });
    const db = drizzleNeon(pool);
    await migrateNeon(db, { migrationsFolder: "./drizzle" });
    await pool.end();
  } else {
    const pool = new PgPool({ connectionString });
    const db = drizzlePg(pool);
    await migratePg(db, { migrationsFolder: "./drizzle" });
    await pool.end();
  }

  console.log("✅ Migrations applied successfully!");
}

runMigrations().catch((err) => {
  console.error("❌ Migration failed:", err);
  process.exit(1);
});
