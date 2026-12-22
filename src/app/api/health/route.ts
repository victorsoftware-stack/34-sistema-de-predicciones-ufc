import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";

export async function GET() {
  try {
    const db = getDb();
    const res = await db.execute(sql`SELECT NOW() AS server_time`);
    return NextResponse.json({
      status: "ok",
      database: "connected",
      serverTimeUtc: res.rows[0]?.server_time ?? new Date().toISOString(),
    });
  } catch (err) {
    console.error("Healthcheck error:", err);
    return NextResponse.json(
      { status: "error", database: "disconnected" },
      { status: 503 }
    );
  }
}
