import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { auditLogs, bouts, events } from "@/db/schema";
import { getCurrentUser, verifyOrigin } from "@/lib/auth";
import { recalculateEventScores } from "@/lib/recalculate";
import { adminBoutResultSchema } from "@/lib/validation";

export async function PATCH(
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
  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = adminBoutResultSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const db = getDb();
    const [boutRow] = await db
      .select()
      .from(bouts)
      .where(eq(bouts.id, id))
      .limit(1);

    if (!boutRow) {
      return NextResponse.json({ error: "BOUT_NOT_FOUND" }, { status: 404 });
    }

    const { status, winnerFighterId, resultMethod, resultRound, resultTime, resultNotes } =
      parsed.data;

    if (status === "COMPLETED") {
      if (
        !winnerFighterId ||
        (winnerFighterId !== boutRow.redFighterId &&
          winnerFighterId !== boutRow.blueFighterId)
      ) {
        return NextResponse.json(
          { error: "INVALID_WINNER_FOR_BOUT" },
          { status: 400 }
        );
      }
      if (!resultMethod) {
        return NextResponse.json(
          { error: "RESULT_METHOD_REQUIRED" },
          { status: 400 }
        );
      }
      if (
        resultRound !== null &&
        resultRound !== undefined &&
        resultRound > boutRow.scheduledRounds
      ) {
        return NextResponse.json(
          { error: "RESULT_ROUND_EXCEEDS_SCHEDULED_ROUNDS" },
          { status: 400 }
        );
      }
    }

    const [updated] = await db
      .update(bouts)
      .set({
        status,
        winnerFighterId: status === "COMPLETED" ? (winnerFighterId ?? null) : null,
        resultMethod: status === "COMPLETED" ? (resultMethod ?? null) : null,
        resultRound: status === "COMPLETED" ? (resultRound ?? null) : null,
        resultTime: status === "COMPLETED" ? (resultTime ?? null) : null,
        resultNotes: resultNotes ?? null,
        updatedAt: new Date(),
      })
      .where(eq(bouts.id, id))
      .returning();

    // Check if all bouts in the event are now resolved -> mark event COMPLETED
    const eventBouts = await db
      .select({ status: bouts.status })
      .from(bouts)
      .where(eq(bouts.eventId, boutRow.eventId));

    const allResolved = eventBouts.every((b) => b.status !== "SCHEDULED");
    if (allResolved) {
      await db
        .update(events)
        .set({ status: "COMPLETED", updatedAt: new Date() })
        .where(eq(events.id, boutRow.eventId));
    }

    await db.insert(auditLogs).values({
      actorUserId: user.id,
      action: "UPDATE_BOUT_RESULT",
      entityType: "bout",
      entityId: id,
      details: {
        status,
        winnerFighterId: updated.winnerFighterId,
        resultMethod: updated.resultMethod,
        resultRound: updated.resultRound,
      },
    });

    const recalc = await recalculateEventScores({
      eventId: boutRow.eventId,
      actorUserId: user.id,
      reason: "AUTO_RECALCULATE_AFTER_RESULT_UPDATE",
    });

    return NextResponse.json({ bout: updated, recalculation: recalc });
  } catch (err) {
    console.error("PATCH /api/admin/bouts/[id]/result error:", err);
    return NextResponse.json({ error: "INTERNAL_ERROR" }, { status: 500 });
  }
}
