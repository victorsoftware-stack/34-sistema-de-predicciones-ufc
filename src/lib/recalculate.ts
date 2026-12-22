import { eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  auditLogs,
  bouts,
  events,
  eventScores,
  predictions,
  scoringRules,
} from "@/db/schema";
import {
  aggregateEventScore,
  DEFAULT_SCORING_RULES,
  scorePrediction,
  type BoutForScoring,
  type PredictionForScoring,
  type PredictionScoreResult,
  type ScoringRulesConfig,
} from "./scoring";

/**
 * Atomically recalculates all prediction points and event_scores for a given event.
 * Fully idempotent: running multiple times or after an admin corrects an official result
 * produces the exact same deterministic totals with zero duplicate points.
 */
export async function recalculateEventScores(params: {
  eventId: string;
  actorUserId?: string | null;
  reason?: string;
}): Promise<{
  eventId: string;
  predictionsScored: number;
  usersUpdated: number;
}> {
  const { eventId, actorUserId = null, reason = "RECALCULATE_EVENT" } = params;
  const db = getDb();

  return db.transaction(async (tx) => {
    const [eventRow] = await tx
      .select()
      .from(events)
      .where(eq(events.id, eventId))
      .limit(1);

    if (!eventRow) {
      throw new Error("EVENT_NOT_FOUND");
    }

    const [rulesRow] = await tx
      .select()
      .from(scoringRules)
      .where(eq(scoringRules.seasonId, eventRow.seasonId))
      .limit(1);

    const rules: ScoringRulesConfig = rulesRow
      ? {
          winnerPoints: rulesRow.winnerPoints,
          methodPoints: rulesRow.methodPoints,
          roundPoints: rulesRow.roundPoints,
          mainEventMultiplier: rulesRow.mainEventMultiplier,
          titleFightMultiplier: rulesRow.titleFightMultiplier,
          lockOfNightMultiplier: rulesRow.lockOfNightMultiplier,
          maxLocksPerEvent: rulesRow.maxLocksPerEvent,
        }
      : DEFAULT_SCORING_RULES;

    const eventBouts = await tx
      .select()
      .from(bouts)
      .where(eq(bouts.eventId, eventId));

    const boutMap = new Map<string, BoutForScoring>();
    for (const b of eventBouts) {
      boutMap.set(b.id, {
        id: b.id,
        redFighterId: b.redFighterId,
        blueFighterId: b.blueFighterId,
        segment: b.segment,
        scheduledRounds: b.scheduledRounds,
        isTitleFight: b.isTitleFight,
        status: b.status,
        winnerFighterId: b.winnerFighterId,
        resultMethod: b.resultMethod,
        resultRound: b.resultRound,
      });
    }

    const eventPredictions = await tx
      .select()
      .from(predictions)
      .where(eq(predictions.eventId, eventId));

    const userScoreBuckets = new Map<string, PredictionScoreResult[]>();

    for (const p of eventPredictions) {
      const bout = boutMap.get(p.boutId);
      if (!bout) continue;

      const predInput: PredictionForScoring = {
        id: p.id,
        userId: p.userId,
        boutId: p.boutId,
        predictedWinnerId: p.predictedWinnerId,
        predictedMethod: p.predictedMethod,
        predictedRound: p.predictedRound,
        isLockOfNight: p.isLockOfNight,
      };

      const scored = scorePrediction(bout, predInput, rules);

      await tx
        .update(predictions)
        .set({
          pointsAwarded: scored.pointsAwarded,
          correctWinner: scored.correctWinner,
          correctMethod: scored.correctMethod,
          correctRound: scored.correctRound,
          isExactPick: scored.isExactPick,
          updatedAt: sql`NOW()`,
        })
        .where(eq(predictions.id, p.id));

      const bucket = userScoreBuckets.get(p.userId) ?? [];
      bucket.push(scored);
      userScoreBuckets.set(p.userId, bucket);
    }

    // Clear stale event_scores for this event and re-insert fresh atomic aggregates
    await tx.delete(eventScores).where(eq(eventScores.eventId, eventId));

    for (const [userId, scoredList] of userScoreBuckets.entries()) {
      const summary = aggregateEventScore(userId, scoredList);
      await tx.insert(eventScores).values({
        userId,
        eventId,
        totalPoints: summary.totalPoints,
        correctWinners: summary.correctWinners,
        correctMethods: summary.correctMethods,
        correctRounds: summary.correctRounds,
        exactPicks: summary.exactPicks,
        totalBoutsPicked: summary.totalBoutsPicked,
      });
    }

    await tx.insert(auditLogs).values({
      actorUserId,
      action: reason,
      entityType: "event",
      entityId: eventId,
      details: {
        predictionsScored: eventPredictions.length,
        usersUpdated: userScoreBuckets.size,
      },
    });

    return {
      eventId,
      predictionsScored: eventPredictions.length,
      usersUpdated: userScoreBuckets.size,
    };
  });
}
