import { z } from "zod";

export function sanitizeText(input: string): string {
  return input
    .replace(/[<>]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export const registerSchema = z.object({
  email: z.string().trim().email().max(120).toLowerCase(),
  username: z
    .string()
    .trim()
    .min(3)
    .max(24)
    .regex(/^[a-zA-Z0-9_-]+$/, "Only letters, numbers, _ and - allowed"),
  displayName: z
    .string()
    .trim()
    .min(2)
    .max(48)
    .transform(sanitizeText),
  password: z.string().min(8).max(72),
  preferredLocale: z.enum(["es", "en"]).optional().default("es"),
});

export const loginSchema = z.object({
  identifier: z.string().trim().min(3).max(120), // email or username
  password: z.string().min(1).max(72),
});

export const predictionUpsertSchema = z.object({
  boutId: z.string().uuid(),
  predictedWinnerId: z.string().uuid(),
  predictedMethod: z.enum(["KO_TKO", "SUBMISSION", "DECISION"]),
  predictedRound: z.number().int().min(1).max(5).nullable().optional(),
  isLockOfNight: z.boolean().optional().default(false),
});

export const createLeagueSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3)
    .max(50)
    .transform(sanitizeText),
  description: z
    .string()
    .trim()
    .max(240)
    .optional()
    .default("")
    .transform(sanitizeText),
  isPublic: z.boolean().optional().default(false),
});

export const joinLeagueSchema = z.object({
  inviteCode: z
    .string()
    .trim()
    .min(6)
    .max(32)
    .transform((v) => v.toUpperCase()),
});

export const adminBoutResultSchema = z.object({
  status: z.enum(["SCHEDULED", "CANCELLED", "NO_CONTEST", "DRAW", "COMPLETED"]),
  winnerFighterId: z.string().uuid().nullable().optional(),
  resultMethod: z
    .enum(["KO_TKO", "SUBMISSION", "DECISION", "DQ"])
    .nullable()
    .optional(),
  resultRound: z.number().int().min(1).max(5).nullable().optional(),
  resultTime: z
    .string()
    .trim()
    .max(10)
    .regex(/^(\d{1,2}:\d{2})?$/, "Format MM:SS")
    .nullable()
    .optional(),
  resultNotes: z
    .string()
    .trim()
    .max(200)
    .nullable()
    .optional()
    .transform((v) => (v ? sanitizeText(v) : null)),
});

export const adminEventCreateSchema = z.object({
  name: z.string().trim().min(4).max(120).transform(sanitizeText),
  shortName: z.string().trim().min(3).max(40).transform(sanitizeText),
  eventType: z.enum(["PPV", "FIGHT_NIGHT"]),
  venue: z.string().trim().min(2).max(100).transform(sanitizeText),
  city: z.string().trim().min(2).max(80).transform(sanitizeText),
  country: z.string().trim().min(2).max(80).transform(sanitizeText),
  eventDate: z.string().datetime(),
  locksAt: z.string().datetime(),
});

export const profilePreferencesSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2)
    .max(48)
    .transform(sanitizeText)
    .optional(),
  preferredLocale: z.enum(["es", "en"]).optional(),
  preferredTheme: z.enum(["dark", "light", "system"]).optional(),
});
