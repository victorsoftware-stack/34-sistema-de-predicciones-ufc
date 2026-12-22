/**
 * Deterministic, pure, idempotent UFC/MMA Prediction Scoring Engine.
 * Zero side effects, zero DB dependencies — 100% unit- and integration-testable.
 */

export type BoutStatus =
  | "SCHEDULED"
  | "CANCELLED"
  | "NO_CONTEST"
  | "DRAW"
  | "COMPLETED";

export type BoutSegment =
  | "MAIN_EVENT"
  | "CO_MAIN"
  | "MAIN_CARD"
  | "PRELIMS"
  | "EARLY_PRELIMS";

export type PredictionMethod = "KO_TKO" | "SUBMISSION" | "DECISION";
export type OfficialMethod = PredictionMethod | "DQ";

export interface ScoringRulesConfig {
  winnerPoints: number; // default 5
  methodPoints: number; // default 3
  roundPoints: number; // default 2
  mainEventMultiplier: number; // default 2.0
  titleFightMultiplier: number; // default 1.5
  lockOfNightMultiplier: number; // default 2.0
  maxLocksPerEvent: number; // default 1
}

export const DEFAULT_SCORING_RULES: ScoringRulesConfig = {
  winnerPoints: 5,
  methodPoints: 3,
  roundPoints: 2,
  mainEventMultiplier: 2.0,
  titleFightMultiplier: 1.5,
  lockOfNightMultiplier: 2.0,
  maxLocksPerEvent: 1,
};

export interface BoutForScoring {
  id: string;
  redFighterId: string;
  blueFighterId: string;
  segment: BoutSegment;
  scheduledRounds: number; // 3 or 5
  isTitleFight: boolean;
  status: BoutStatus;
  winnerFighterId: string | null;
  resultMethod: OfficialMethod | null;
  resultRound: number | null;
}

export interface PredictionForScoring {
  id: string;
  userId: string;
  boutId: string;
  predictedWinnerId: string;
  predictedMethod: PredictionMethod;
  predictedRound: number | null;
  isLockOfNight: boolean;
}

export interface PredictionScoreResult {
  predictionId: string;
  boutId: string;
  pointsAwarded: number;
  basePoints: number;
  appliedMultiplier: number;
  correctWinner: boolean;
  correctMethod: boolean;
  correctRound: boolean;
  isExactPick: boolean;
}

export interface EventScoreSummary {
  userId: string;
  totalPoints: number;
  correctWinners: number;
  correctMethods: number;
  correctRounds: number;
  exactPicks: number;
  totalBoutsPicked: number;
}

/**
 * Validates that a prediction's fighter, method, and round are coherent with the bout.
 */
export function validatePredictionCoherence(params: {
  predictedWinnerId: string;
  predictedMethod: PredictionMethod;
  predictedRound: number | null | undefined;
  redFighterId: string;
  blueFighterId: string;
  scheduledRounds: number;
}): { valid: true } | { valid: false; reason: string } {
  const {
    predictedWinnerId,
    predictedMethod,
    predictedRound,
    redFighterId,
    blueFighterId,
    scheduledRounds,
  } = params;

  if (
    predictedWinnerId !== redFighterId &&
    predictedWinnerId !== blueFighterId
  ) {
    return { valid: false, reason: "INVALID_FIGHTER_FOR_BOUT" };
  }

  if (scheduledRounds !== 3 && scheduledRounds !== 5) {
    return { valid: false, reason: "INVALID_SCHEDULED_ROUNDS" };
  }

  if (predictedMethod === "DECISION") {
    if (predictedRound !== null && predictedRound !== undefined) {
      return { valid: false, reason: "DECISION_CANNOT_HAVE_ROUND" };
    }
    return { valid: true };
  }

  // KO_TKO or SUBMISSION must specify an integer round within 1..scheduledRounds
  if (
    predictedRound === null ||
    predictedRound === undefined ||
    !Number.isInteger(predictedRound) ||
    predictedRound < 1 ||
    predictedRound > scheduledRounds
  ) {
    return { valid: false, reason: "INVALID_ROUND_FOR_BOUT_LENGTH" };
  }

  return { valid: true };
}

/**
 * Computes the score for a single prediction against the official bout result.
 * Rules:
 * - CANCELLED, NO_CONTEST, DRAW, or SCHEDULED -> 0 points.
 * - Must pick correct winner to earn any points.
 * - Winner correct: +winnerPoints (5).
 * - If winner correct AND resultMethod === 'DQ': only winner points (no method/round bonus).
 * - If winner correct AND method matches: +methodPoints (3).
 *   - If method is DECISION: exact pick achieved (+roundPoints bonus for full exact match on decision = 10 base pts).
 *   - If method is KO_TKO or SUBMISSION and round matches: +roundPoints (2) and exact pick achieved (10 base pts).
 * - Multipliers:
 *   - Highest bout multiplier applies: MAIN_EVENT (2.0x) vs Title Fight (1.5x), not stacked with each other.
 *   - Lock of the Night wildcard multiplies by lockOfNightMultiplier (2.0x) on top of base bout multiplier.
 *   - Final points are rounded to the nearest integer.
 */
export function scorePrediction(
  bout: BoutForScoring,
  prediction: PredictionForScoring,
  rules: ScoringRulesConfig = DEFAULT_SCORING_RULES
): PredictionScoreResult {
  const zeroResult: PredictionScoreResult = {
    predictionId: prediction.id,
    boutId: bout.id,
    pointsAwarded: 0,
    basePoints: 0,
    appliedMultiplier: 1,
    correctWinner: false,
    correctMethod: false,
    correctRound: false,
    isExactPick: false,
  };

  if (
    bout.status !== "COMPLETED" ||
    !bout.winnerFighterId ||
    !bout.resultMethod
  ) {
    return zeroResult;
  }

  const correctWinner = prediction.predictedWinnerId === bout.winnerFighterId;
  if (!correctWinner) {
    return zeroResult;
  }

  let basePoints = rules.winnerPoints;
  let correctMethod = false;
  let correctRound = false;
  let isExactPick = false;

  if (bout.resultMethod !== "DQ") {
    if (prediction.predictedMethod === bout.resultMethod) {
      correctMethod = true;
      basePoints += rules.methodPoints;

      if (bout.resultMethod === "DECISION") {
        // Decision has no finish round; matching winner + decision is an exact pick
        correctRound = true;
        isExactPick = true;
        basePoints += rules.roundPoints;
      } else if (
        bout.resultRound !== null &&
        prediction.predictedRound === bout.resultRound
      ) {
        correctRound = true;
        isExactPick = true;
        basePoints += rules.roundPoints;
      }
    }
  }

  let boutMultiplier = 1;
  if (bout.segment === "MAIN_EVENT") {
    boutMultiplier = Math.max(boutMultiplier, rules.mainEventMultiplier);
  } else if (bout.isTitleFight) {
    boutMultiplier = Math.max(boutMultiplier, rules.titleFightMultiplier);
  }

  const lockMultiplier = prediction.isLockOfNight
    ? rules.lockOfNightMultiplier
    : 1;
  const appliedMultiplier = boutMultiplier * lockMultiplier;
  const pointsAwarded = Math.round(basePoints * appliedMultiplier);

  return {
    predictionId: prediction.id,
    boutId: bout.id,
    pointsAwarded,
    basePoints,
    appliedMultiplier,
    correctWinner,
    correctMethod,
    correctRound,
    isExactPick,
  };
}

/**
 * Aggregates scored predictions for a user across an event.
 */
export function aggregateEventScore(
  userId: string,
  scoredPredictions: PredictionScoreResult[]
): EventScoreSummary {
  return scoredPredictions.reduce<EventScoreSummary>(
    (acc, item) => ({
      userId,
      totalPoints: acc.totalPoints + item.pointsAwarded,
      correctWinners: acc.correctWinners + (item.correctWinner ? 1 : 0),
      correctMethods: acc.correctMethods + (item.correctMethod ? 1 : 0),
      correctRounds: acc.correctRounds + (item.correctRound ? 1 : 0),
      exactPicks: acc.exactPicks + (item.isExactPick ? 1 : 0),
      totalBoutsPicked: acc.totalBoutsPicked + 1,
    }),
    {
      userId,
      totalPoints: 0,
      correctWinners: 0,
      correctMethods: 0,
      correctRounds: 0,
      exactPicks: 0,
      totalBoutsPicked: 0,
    }
  );
}

/**
 * Deterministic tiebreaker comparator for leaderboards (Pound-for-Pound & Event):
 * 1. totalPoints DESC
 * 2. exactPicks DESC
 * 3. correctWinners DESC
 * 4. correctMethods DESC
 * 5. correctRounds DESC
 * 6. username ASC (deterministic final fallback)
 */
export interface LeaderboardRow {
  userId: string;
  username: string;
  displayName: string;
  totalPoints: number;
  exactPicks: number;
  correctWinners: number;
  correctMethods: number;
  correctRounds: number;
  totalBoutsPicked: number;
}

export function compareLeaderboardRows(
  a: LeaderboardRow,
  b: LeaderboardRow
): number {
  if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
  if (b.exactPicks !== a.exactPicks) return b.exactPicks - a.exactPicks;
  if (b.correctWinners !== a.correctWinners)
    return b.correctWinners - a.correctWinners;
  if (b.correctMethods !== a.correctMethods)
    return b.correctMethods - a.correctMethods;
  if (b.correctRounds !== a.correctRounds)
    return b.correctRounds - a.correctRounds;
  return a.username.localeCompare(b.username);
}
