import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { bouts, events, eventScores, predictions } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const db = getDb();
    const user = await getCurrentUser();
    const serverNow = new Date();

    const allEvents = await db
      .select()
      .from(events)
      .orderBy(asc(events.eventDate));

    const allBouts = await db
      .select({ id: bouts.id, eventId: bouts.eventId, status: bouts.status })
      .from(bouts);

    const userPreds = user
      ? await db
          .select({ eventId: predictions.eventId, boutId: predictions.boutId })
          .from(predictions)
          .where(eq(predictions.userId, user.id))
      : [];

    const userEventScores = user
      ? await db
          .select()
          .from(eventScores)
          .where(eq(eventScores.userId, user.id))
      : [];

    const scoreMap = new Map(userEventScores.map((s) => [s.eventId, s]));

    const enriched = allEvents.map((ev) => {
      const evBouts = allBouts.filter(
        (b) => b.eventId === ev.id && b.status !== "CANCELLED"
      );
      const pickedCount = userPreds.filter((p) => p.eventId === ev.id).length;
      const isLocked =
        ev.status !== "UPCOMING" || serverNow.getTime() >= ev.locksAt.getTime();
      const myScore = scoreMap.get(ev.id) ?? null;

      return {
        ...ev,
        isLocked,
        totalBouts: evBouts.length,
        userPickedCount: pickedCount,
        unpickedCount: Math.max(0, evBouts.length - pickedCount),
        userScore: myScore
          ? {
              totalPoints: myScore.totalPoints,
              exactPicks: myScore.exactPicks,
              correctWinners: myScore.correctWinners,
            }
          : null,
      };
    });

    return NextResponse.json({
      serverTimeUtc: serverNow.toISOString(),
      events: enriched,
    });
  } catch (err) {
    console.error("GET /api/events error:", err);
    return NextResponse.json({ error: "INTERNAL_ERROR" }, { status: 500 });
  }
}
