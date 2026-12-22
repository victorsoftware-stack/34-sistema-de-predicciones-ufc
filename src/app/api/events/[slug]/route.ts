import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  bouts,
  events,
  eventScores,
  fighters,
  predictions,
  users,
  weightClasses,
} from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { compareLeaderboardRows } from "@/lib/scoring";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const db = getDb();
    const user = await getCurrentUser();
    const serverNow = new Date();

    const [eventRow] = await db
      .select()
      .from(events)
      .where(eq(events.slug, slug))
      .limit(1);

    if (!eventRow) {
      return NextResponse.json({ error: "EVENT_NOT_FOUND" }, { status: 404 });
    }

    const isLocked =
      eventRow.status !== "UPCOMING" ||
      serverNow.getTime() >= eventRow.locksAt.getTime();

    const eventBouts = await db
      .select()
      .from(bouts)
      .where(eq(bouts.eventId, eventRow.id))
      .orderBy(asc(bouts.boutOrder));

    const allFighters = await db.select().from(fighters);
    const fighterMap = new Map(allFighters.map((f) => [f.id, f]));

    const allWeightClasses = await db.select().from(weightClasses);
    const wcMap = new Map(allWeightClasses.map((w) => [w.id, w]));

    const allEventPredictions = await db
      .select()
      .from(predictions)
      .where(eq(predictions.eventId, eventRow.id));

    const enrichedBouts = eventBouts.map((b) => {
      const boutPreds = allEventPredictions.filter((p) => p.boutId === b.id);
      const totalVotes = boutPreds.length;
      const redVotes = boutPreds.filter(
        (p) => p.predictedWinnerId === b.redFighterId
      ).length;
      const redPct =
        totalVotes > 0 ? Math.round((redVotes / totalVotes) * 100) : 50;
      const bluePct = totalVotes > 0 ? 100 - redPct : 50;

      const myPick = user
        ? boutPreds.find((p) => p.userId === user.id) ?? null
        : null;

      return {
        ...b,
        weightClass: wcMap.get(b.weightClassId) ?? null,
        redFighter: fighterMap.get(b.redFighterId) ?? null,
        blueFighter: fighterMap.get(b.blueFighterId) ?? null,
        consensus: {
          totalVotes,
          redPct,
          bluePct,
        },
        myPick: myPick
          ? {
              id: myPick.id,
              predictedWinnerId: myPick.predictedWinnerId,
              predictedMethod: myPick.predictedMethod,
              predictedRound: myPick.predictedRound,
              isLockOfNight: myPick.isLockOfNight,
              pointsAwarded: myPick.pointsAwarded,
              correctWinner: myPick.correctWinner,
              correctMethod: myPick.correctMethod,
              correctRound: myPick.correctRound,
              isExactPick: myPick.isExactPick,
            }
          : null,
      };
    });

    // ANTI-CHEAT: Never expose other users' picks before the official lock time!
    let revealedCommunityPicks: Array<{
      boutId: string;
      username: string;
      displayName: string;
      predictedWinnerId: string;
      predictedMethod: string;
      predictedRound: number | null;
      isLockOfNight: boolean;
      pointsAwarded: number;
    }> = [];

    let eventLeaderboard: Array<{
      rank: number;
      userId: string;
      username: string;
      displayName: string;
      totalPoints: number;
      exactPicks: number;
      correctWinners: number;
      correctMethods: number;
      correctRounds: number;
      totalBoutsPicked: number;
    }> = [];

    if (isLocked) {
      const allUsers = await db
        .select({
          id: users.id,
          username: users.username,
          displayName: users.displayName,
        })
        .from(users);
      const userMap = new Map(allUsers.map((u) => [u.id, u]));

      revealedCommunityPicks = allEventPredictions.map((p) => {
        const u = userMap.get(p.userId);
        return {
          boutId: p.boutId,
          username: u?.username ?? "unknown",
          displayName: u?.displayName ?? "Fighter",
          predictedWinnerId: p.predictedWinnerId,
          predictedMethod: p.predictedMethod,
          predictedRound: p.predictedRound,
          isLockOfNight: p.isLockOfNight,
          pointsAwarded: p.pointsAwarded,
        };
      });

      const scores = await db
        .select()
        .from(eventScores)
        .where(eq(eventScores.eventId, eventRow.id));

      const rows = scores
        .map((s) => {
          const u = userMap.get(s.userId);
          return {
            userId: s.userId,
            username: u?.username ?? "unknown",
            displayName: u?.displayName ?? "Fighter",
            totalPoints: s.totalPoints,
            exactPicks: s.exactPicks,
            correctWinners: s.correctWinners,
            correctMethods: s.correctMethods,
            correctRounds: s.correctRounds,
            totalBoutsPicked: s.totalBoutsPicked,
          };
        })
        .sort(compareLeaderboardRows);

      eventLeaderboard = rows.map((r, idx) => ({ rank: idx + 1, ...r }));
    }

    return NextResponse.json({
      serverTimeUtc: serverNow.toISOString(),
      event: {
        ...eventRow,
        isLocked,
      },
      bouts: enrichedBouts,
      picksHidden: !isLocked,
      communityPicks: revealedCommunityPicks,
      eventLeaderboard,
    });
  } catch (err) {
    console.error("GET /api/events/[slug] error:", err);
    return NextResponse.json({ error: "INTERNAL_ERROR" }, { status: 500 });
  }
}
