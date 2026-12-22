import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { bouts, events, predictions } from "@/db/schema";
import { getCurrentUser, verifyOrigin } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { validatePredictionCoherence } from "@/lib/scoring";
import { predictionUpsertSchema } from "@/lib/validation";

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
    key: `pick:${user.id}:${ip}`,
    limit: 60,
    windowMs: 60 * 1000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "RATE_LIMITED", retryAfterSeconds: rl.retryAfterSeconds },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = predictionUpsertSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const {
      boutId,
      predictedWinnerId,
      predictedMethod,
      predictedRound,
      isLockOfNight,
    } = parsed.data;

    const normalizedRound =
      predictedMethod === "DECISION" ? null : (predictedRound ?? null);

    const db = getDb();

    const [boutRow] = await db
      .select()
      .from(bouts)
      .where(eq(bouts.id, boutId))
      .limit(1);

    if (!boutRow) {
      return NextResponse.json({ error: "BOUT_NOT_FOUND" }, { status: 404 });
    }

    if (boutRow.status !== "SCHEDULED") {
      return NextResponse.json(
        { error: "BOUT_NOT_OPEN_FOR_PICKS" },
        { status: 403 }
      );
    }

    const [eventRow] = await db
      .select()
      .from(events)
      .where(eq(events.id, boutRow.eventId))
      .limit(1);

    if (!eventRow) {
      return NextResponse.json({ error: "EVENT_NOT_FOUND" }, { status: 404 });
    }

    // ANTI-CHEAT: Strict server UTC lock enforcement (never trust client clock)
    const serverNow = new Date();
    if (
      eventRow.status !== "UPCOMING" ||
      serverNow.getTime() >= eventRow.locksAt.getTime()
    ) {
      return NextResponse.json(
        {
          error: "EVENT_LOCKED",
          locksAt: eventRow.locksAt.toISOString(),
          serverTimeUtc: serverNow.toISOString(),
        },
        { status: 403 }
      );
    }

    // Validate fighter belongs to bout + method & round coherence (3 vs 5 rounds, no round for DECISION)
    const coherence = validatePredictionCoherence({
      predictedWinnerId,
      predictedMethod,
      predictedRound: normalizedRound,
      redFighterId: boutRow.redFighterId,
      blueFighterId: boutRow.blueFighterId,
      scheduledRounds: boutRow.scheduledRounds,
    });

    if (!coherence.valid) {
      return NextResponse.json(
        { error: coherence.reason },
        { status: 400 }
      );
    }

    // Transactional upsert: enforces max 1 Lock of the Night per user per event
    const saved = await db.transaction(async (tx) => {
      if (isLockOfNight) {
        await tx
          .update(predictions)
          .set({ isLockOfNight: false, updatedAt: sql`NOW()` })
          .where(
            and(
              eq(predictions.userId, user.id),
              eq(predictions.eventId, eventRow.id)
            )
          );
      }

      const [row] = await tx
        .insert(predictions)
        .values({
          userId: user.id,
          eventId: eventRow.id,
          boutId: boutRow.id,
          predictedWinnerId,
          predictedMethod,
          predictedRound: normalizedRound,
          isLockOfNight,
        })
        .onConflictDoUpdate({
          target: [predictions.userId, predictions.boutId],
          set: {
            predictedWinnerId,
            predictedMethod,
            predictedRound: normalizedRound,
            isLockOfNight,
            updatedAt: sql`NOW()`,
          },
        })
        .returning();

      return row;
    });

    return NextResponse.json({ prediction: saved });
  } catch (err) {
    console.error("POST /api/predictions error:", err);
    return NextResponse.json({ error: "INTERNAL_ERROR" }, { status: 500 });
  }
}
