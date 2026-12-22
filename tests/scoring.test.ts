import { describe, it, expect } from "vitest";
import {
  aggregateEventScore,
  compareLeaderboardRows,
  DEFAULT_SCORING_RULES,
  scorePrediction,
  validatePredictionCoherence,
  type BoutForScoring,
  type PredictionForScoring,
} from "@/lib/scoring";

const RED = "11111111-1111-4111-8111-111111111111";
const BLUE = "22222222-2222-4222-8222-222222222222";
const OTHER = "33333333-3333-4333-8333-333333333333";

function makeBout(overrides: Partial<BoutForScoring> = {}): BoutForScoring {
  return {
    id: "bout-1",
    redFighterId: RED,
    blueFighterId: BLUE,
    segment: "MAIN_CARD",
    scheduledRounds: 3,
    isTitleFight: false,
    status: "COMPLETED",
    winnerFighterId: RED,
    resultMethod: "KO_TKO",
    resultRound: 2,
    ...overrides,
  };
}

function makePrediction(
  overrides: Partial<PredictionForScoring> = {}
): PredictionForScoring {
  return {
    id: "pred-1",
    userId: "user-1",
    boutId: "bout-1",
    predictedWinnerId: RED,
    predictedMethod: "KO_TKO",
    predictedRound: 2,
    isLockOfNight: false,
    ...overrides,
  };
}

describe("UFC Prediction Coherence Validation", () => {
  it("rejects fighter not participating in bout", () => {
    const res = validatePredictionCoherence({
      predictedWinnerId: OTHER,
      predictedMethod: "KO_TKO",
      predictedRound: 1,
      redFighterId: RED,
      blueFighterId: BLUE,
      scheduledRounds: 3,
    });
    expect(res).toEqual({ valid: false, reason: "INVALID_FIGHTER_FOR_BOUT" });
  });

  it("rejects round 4 or 5 in a 3-round bout", () => {
    const r4 = validatePredictionCoherence({
      predictedWinnerId: RED,
      predictedMethod: "KO_TKO",
      predictedRound: 4,
      redFighterId: RED,
      blueFighterId: BLUE,
      scheduledRounds: 3,
    });
    expect(r4).toEqual({
      valid: false,
      reason: "INVALID_ROUND_FOR_BOUT_LENGTH",
    });

    const r5 = validatePredictionCoherence({
      predictedWinnerId: RED,
      predictedMethod: "SUBMISSION",
      predictedRound: 5,
      redFighterId: RED,
      blueFighterId: BLUE,
      scheduledRounds: 5,
    });
    expect(r5).toEqual({ valid: true });
  });

  it("rejects a round number when method is DECISION", () => {
    const res = validatePredictionCoherence({
      predictedWinnerId: RED,
      predictedMethod: "DECISION",
      predictedRound: 3,
      redFighterId: RED,
      blueFighterId: BLUE,
      scheduledRounds: 3,
    });
    expect(res).toEqual({
      valid: false,
      reason: "DECISION_CANNOT_HAVE_ROUND",
    });

    const validDec = validatePredictionCoherence({
      predictedWinnerId: RED,
      predictedMethod: "DECISION",
      predictedRound: null,
      redFighterId: RED,
      blueFighterId: BLUE,
      scheduledRounds: 3,
    });
    expect(validDec).toEqual({ valid: true });
  });
});

describe("Deterministic & Idempotent UFC Scoring Engine", () => {
  it("awards 0 points when winner is wrong", () => {
    const res = scorePrediction(
      makeBout(),
      makePrediction({ predictedWinnerId: BLUE })
    );
    expect(res.pointsAwarded).toBe(0);
    expect(res.correctWinner).toBe(false);
    expect(res.isExactPick).toBe(false);
  });

  it("awards +5 points for winner only", () => {
    const res = scorePrediction(
      makeBout(),
      makePrediction({ predictedMethod: "SUBMISSION", predictedRound: 1 })
    );
    expect(res.pointsAwarded).toBe(5);
    expect(res.correctWinner).toBe(true);
    expect(res.correctMethod).toBe(false);
    expect(res.correctRound).toBe(false);
    expect(res.isExactPick).toBe(false);
  });

  it("awards +8 points for winner + method (wrong round)", () => {
    const res = scorePrediction(
      makeBout(),
      makePrediction({ predictedMethod: "KO_TKO", predictedRound: 1 })
    );
    expect(res.pointsAwarded).toBe(8);
    expect(res.correctWinner).toBe(true);
    expect(res.correctMethod).toBe(true);
    expect(res.correctRound).toBe(false);
    expect(res.isExactPick).toBe(false);
  });

  it("awards +10 points for exact pick (winner + method + round)", () => {
    const res = scorePrediction(makeBout(), makePrediction());
    expect(res.pointsAwarded).toBe(10);
    expect(res.isExactPick).toBe(true);
  });

  it("awards +10 exact points when predicting DECISION correctly", () => {
    const res = scorePrediction(
      makeBout({ resultMethod: "DECISION", resultRound: 3 }),
      makePrediction({ predictedMethod: "DECISION", predictedRound: null })
    );
    expect(res.pointsAwarded).toBe(10);
    expect(res.isExactPick).toBe(true);
  });

  it("applies Main Event x2, Title Fight x1.5, and Lock of the Night x2 multipliers", () => {
    const mainEvent = scorePrediction(
      makeBout({ segment: "MAIN_EVENT", isTitleFight: true }),
      makePrediction({ isLockOfNight: false })
    );
    expect(mainEvent.pointsAwarded).toBe(20); // 10 * 2.0

    const titleCoMain = scorePrediction(
      makeBout({ segment: "CO_MAIN", isTitleFight: true }),
      makePrediction({ isLockOfNight: false })
    );
    expect(titleCoMain.pointsAwarded).toBe(15); // 10 * 1.5

    const mainWithLock = scorePrediction(
      makeBout({ segment: "MAIN_EVENT", isTitleFight: true }),
      makePrediction({ isLockOfNight: true })
    );
    expect(mainWithLock.pointsAwarded).toBe(40); // 10 * 2.0 * 2.0
  });

  it("handles MMA contingencies: CANCELLED, NO_CONTEST, DRAW -> 0 pts, DQ -> winner only", () => {
    for (const status of ["CANCELLED", "NO_CONTEST", "DRAW"] as const) {
      const res = scorePrediction(
        makeBout({ status, winnerFighterId: null, resultMethod: null }),
        makePrediction()
      );
      expect(res.pointsAwarded).toBe(0);
    }

    const dq = scorePrediction(
      makeBout({ resultMethod: "DQ", resultRound: 2 }),
      makePrediction()
    );
    expect(dq.pointsAwarded).toBe(DEFAULT_SCORING_RULES.winnerPoints);
    expect(dq.correctWinner).toBe(true);
    expect(dq.correctMethod).toBe(false);
    expect(dq.isExactPick).toBe(false);
  });

  it("is strictly idempotent and aggregates tiebreakers deterministically", () => {
    const first = scorePrediction(makeBout(), makePrediction());
    const second = scorePrediction(makeBout(), makePrediction());
    expect(first).toEqual(second);

    const summary = aggregateEventScore("u1", [first]);
    expect(summary.totalPoints).toBe(10);
    expect(summary.exactPicks).toBe(1);

    const rows = [
      {
        userId: "u2",
        username: "bravo",
        displayName: "Bravo",
        totalPoints: 30,
        exactPicks: 1,
        correctWinners: 3,
        correctMethods: 2,
        correctRounds: 1,
        totalBoutsPicked: 4,
      },
      {
        userId: "u1",
        username: "alpha",
        displayName: "Alpha",
        totalPoints: 30,
        exactPicks: 2,
        correctWinners: 3,
        correctMethods: 2,
        correctRounds: 2,
        totalBoutsPicked: 4,
      },
    ].sort(compareLeaderboardRows);

    expect(rows[0].username).toBe("alpha");
  });
});
