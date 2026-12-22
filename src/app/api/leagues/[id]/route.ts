import { NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { eventScores, leagueMembers, leagues, users } from "@/db/schema";
import { getCurrentUser, verifyOrigin } from "@/lib/auth";
import { compareLeaderboardRows, type LeaderboardRow } from "@/lib/scoring";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const { id } = await context.params;
  const db = getDb();

  const [league] = await db
    .select()
    .from(leagues)
    .where(eq(leagues.id, id))
    .limit(1);

  if (!league) {
    return NextResponse.json({ error: "LEAGUE_NOT_FOUND" }, { status: 404 });
  }

  // ANTI-IDOR: Verify membership unless public or ADMIN
  const [membership] = await db
    .select()
    .from(leagueMembers)
    .where(
      and(eq(leagueMembers.leagueId, id), eq(leagueMembers.userId, user.id))
    )
    .limit(1);

  if (!league.isPublic && !membership && user.role !== "ADMIN") {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  const members = await db
    .select({
      userId: leagueMembers.userId,
      role: leagueMembers.role,
      joinedAt: leagueMembers.joinedAt,
      username: users.username,
      displayName: users.displayName,
    })
    .from(leagueMembers)
    .innerJoin(users, eq(leagueMembers.userId, users.id))
    .where(eq(leagueMembers.leagueId, id));

  const memberIds = members.map((m) => m.userId);
  const scores =
    memberIds.length > 0
      ? await db
          .select()
          .from(eventScores)
          .where(inArray(eventScores.userId, memberIds))
      : [];

  const agg = new Map<string, LeaderboardRow>();
  for (const m of members) {
    agg.set(m.userId, {
      userId: m.userId,
      username: m.username,
      displayName: m.displayName,
      totalPoints: 0,
      exactPicks: 0,
      correctWinners: 0,
      correctMethods: 0,
      correctRounds: 0,
      totalBoutsPicked: 0,
    });
  }

  for (const s of scores) {
    const row = agg.get(s.userId);
    if (!row) continue;
    row.totalPoints += s.totalPoints;
    row.exactPicks += s.exactPicks;
    row.correctWinners += s.correctWinners;
    row.correctMethods += s.correctMethods;
    row.correctRounds += s.correctRounds;
    row.totalBoutsPicked += s.totalBoutsPicked;
  }

  const leaderboard = Array.from(agg.values())
    .sort(compareLeaderboardRows)
    .map((r, idx) => ({ rank: idx + 1, ...r }));

  return NextResponse.json({
    league,
    myRole: membership?.role ?? null,
    members,
    leaderboard,
  });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifyOrigin(request)) {
    return NextResponse.json({ error: "INVALID_ORIGIN" }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const { id } = await context.params;
  const db = getDb();

  const [league] = await db
    .select()
    .from(leagues)
    .where(eq(leagues.id, id))
    .limit(1);

  if (!league) {
    return NextResponse.json({ error: "LEAGUE_NOT_FOUND" }, { status: 404 });
  }

  if (league.ownerId !== user.id && user.role !== "ADMIN") {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  await db.delete(leagues).where(eq(leagues.id, id));
  return NextResponse.json({ deleted: true });
}
