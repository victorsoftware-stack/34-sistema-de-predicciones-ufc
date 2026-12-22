import { NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { eventScores, leagueMembers, leagues, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { compareLeaderboardRows, type LeaderboardRow } from "@/lib/scoring";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const eventId = searchParams.get("eventId");
    const leagueId = searchParams.get("leagueId");
    const db = getDb();

    let allowedUserIds: string[] | null = null;

    if (leagueId) {
      const user = await getCurrentUser();
      const [league] = await db
        .select()
        .from(leagues)
        .where(eq(leagues.id, leagueId))
        .limit(1);

      if (!league) {
        return NextResponse.json(
          { error: "LEAGUE_NOT_FOUND" },
          { status: 404 }
        );
      }

      // ANTI-IDOR: Private leagues can only be queried by their members or ADMIN
      if (!league.isPublic) {
        if (!user) {
          return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
        }
        if (user.role !== "ADMIN") {
          const [membership] = await db
            .select({ id: leagueMembers.id })
            .from(leagueMembers)
            .where(
              and(
                eq(leagueMembers.leagueId, leagueId),
                eq(leagueMembers.userId, user.id)
              )
            )
            .limit(1);
          if (!membership) {
            return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
          }
        }
      }

      const members = await db
        .select({ userId: leagueMembers.userId })
        .from(leagueMembers)
        .where(eq(leagueMembers.leagueId, leagueId));
      allowedUserIds = members.map((m) => m.userId);
    }

    const userList =
      allowedUserIds && allowedUserIds.length > 0
        ? await db
            .select({
              id: users.id,
              username: users.username,
              displayName: users.displayName,
            })
            .from(users)
            .where(inArray(users.id, allowedUserIds))
        : allowedUserIds && allowedUserIds.length === 0
          ? []
          : await db
              .select({
                id: users.id,
                username: users.username,
                displayName: users.displayName,
              })
              .from(users);

    const scoreRows = eventId
      ? await db
          .select()
          .from(eventScores)
          .where(eq(eventScores.eventId, eventId))
      : await db.select().from(eventScores);

    const aggMap = new Map<string, LeaderboardRow>();
    for (const u of userList) {
      aggMap.set(u.id, {
        userId: u.id,
        username: u.username,
        displayName: u.displayName,
        totalPoints: 0,
        exactPicks: 0,
        correctWinners: 0,
        correctMethods: 0,
        correctRounds: 0,
        totalBoutsPicked: 0,
      });
    }

    for (const s of scoreRows) {
      const existing = aggMap.get(s.userId);
      if (!existing) continue;
      existing.totalPoints += s.totalPoints;
      existing.exactPicks += s.exactPicks;
      existing.correctWinners += s.correctWinners;
      existing.correctMethods += s.correctMethods;
      existing.correctRounds += s.correctRounds;
      existing.totalBoutsPicked += s.totalBoutsPicked;
    }

    const sorted = Array.from(aggMap.values())
      .sort(compareLeaderboardRows)
      .map((row, idx) => ({
        rank: idx + 1,
        ...row,
        accuracyPct:
          row.totalBoutsPicked > 0
            ? Math.round((row.correctWinners / row.totalBoutsPicked) * 100)
            : 0,
      }));

    return NextResponse.json({ rankings: sorted });
  } catch (err) {
    console.error("GET /api/rankings error:", err);
    return NextResponse.json({ error: "INTERNAL_ERROR" }, { status: 500 });
  }
}
