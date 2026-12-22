import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { leagueMembers, leagues } from "@/db/schema";
import { getCurrentUser, verifyOrigin } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { joinLeagueSchema } from "@/lib/validation";

export async function POST(request: Request) {
  if (!verifyOrigin(request)) {
    return NextResponse.json({ error: "INVALID_ORIGIN" }, { status: 403 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const ip = getClientIp(request);
  const rl = checkRateLimit({
    key: `join-league:${user.id}:${ip}`,
    limit: 10,
    windowMs: 15 * 60 * 1000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "RATE_LIMITED", retryAfterSeconds: rl.retryAfterSeconds },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = joinLeagueSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "VALIDATION_ERROR" }, { status: 400 });
    }

    const db = getDb();
    const [league] = await db
      .select()
      .from(leagues)
      .where(eq(leagues.inviteCode, parsed.data.inviteCode))
      .limit(1);

    if (!league) {
      return NextResponse.json(
        { error: "INVALID_INVITE_CODE" },
        { status: 404 }
      );
    }

    await db
      .insert(leagueMembers)
      .values({
        leagueId: league.id,
        userId: user.id,
        role: "MEMBER",
      })
      .onConflictDoNothing();

    return NextResponse.json({ league });
  } catch (err) {
    console.error("POST /api/leagues/join error:", err);
    return NextResponse.json({ error: "INTERNAL_ERROR" }, { status: 500 });
  }
}
