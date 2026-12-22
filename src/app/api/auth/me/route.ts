import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { events, eventScores, users } from "@/db/schema";
import { getCurrentUser, verifyOrigin } from "@/lib/auth";
import { profilePreferencesSchema } from "@/lib/validation";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ user: null, stats: null });
  }

  const db = getDb();
  const scores = await db
    .select({
      eventId: eventScores.eventId,
      eventName: events.name,
      eventShortName: events.shortName,
      eventSlug: events.slug,
      eventDate: events.eventDate,
      totalPoints: eventScores.totalPoints,
      correctWinners: eventScores.correctWinners,
      correctMethods: eventScores.correctMethods,
      correctRounds: eventScores.correctRounds,
      exactPicks: eventScores.exactPicks,
      totalBoutsPicked: eventScores.totalBoutsPicked,
    })
    .from(eventScores)
    .innerJoin(events, eq(eventScores.eventId, events.id))
    .where(eq(eventScores.userId, user.id))
    .orderBy(desc(events.eventDate));

  const totals = scores.reduce(
    (acc, s) => ({
      totalPoints: acc.totalPoints + s.totalPoints,
      correctWinners: acc.correctWinners + s.correctWinners,
      correctMethods: acc.correctMethods + s.correctMethods,
      correctRounds: acc.correctRounds + s.correctRounds,
      exactPicks: acc.exactPicks + s.exactPicks,
      totalBoutsPicked: acc.totalBoutsPicked + s.totalBoutsPicked,
    }),
    {
      totalPoints: 0,
      correctWinners: 0,
      correctMethods: 0,
      correctRounds: 0,
      exactPicks: 0,
      totalBoutsPicked: 0,
    }
  );

  return NextResponse.json({
    user,
    stats: {
      ...totals,
      winnerAccuracy:
        totals.totalBoutsPicked > 0
          ? Math.round((totals.correctWinners / totals.totalBoutsPicked) * 100)
          : 0,
      methodAccuracy:
        totals.totalBoutsPicked > 0
          ? Math.round((totals.correctMethods / totals.totalBoutsPicked) * 100)
          : 0,
      roundAccuracy:
        totals.totalBoutsPicked > 0
          ? Math.round((totals.correctRounds / totals.totalBoutsPicked) * 100)
          : 0,
      eventsBreakdown: scores,
    },
  });
}

export async function PATCH(request: Request) {
  if (!verifyOrigin(request)) {
    return NextResponse.json({ error: "INVALID_ORIGIN" }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = profilePreferencesSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "VALIDATION_ERROR" }, { status: 400 });
  }

  const db = getDb();
  const [updated] = await db
    .update(users)
    .set({
      ...(parsed.data.displayName ? { displayName: parsed.data.displayName } : {}),
      ...(parsed.data.preferredLocale
        ? { preferredLocale: parsed.data.preferredLocale }
        : {}),
      ...(parsed.data.preferredTheme
        ? { preferredTheme: parsed.data.preferredTheme }
        : {}),
      updatedAt: new Date(),
    })
    .where(eq(users.id, user.id))
    .returning({
      id: users.id,
      email: users.email,
      username: users.username,
      displayName: users.displayName,
      role: users.role,
      preferredLocale: users.preferredLocale,
      preferredTheme: users.preferredTheme,
    });

  return NextResponse.json({ user: updated });
}
