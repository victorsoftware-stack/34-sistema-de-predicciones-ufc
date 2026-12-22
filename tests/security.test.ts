import { describe, it, expect } from "vitest";
import {
  generateInviteCode,
  hashPassword,
  verifyOrigin,
  verifyPassword,
} from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  createLeagueSchema,
  predictionUpsertSchema,
  registerSchema,
  sanitizeText,
} from "@/lib/validation";
import nextConfig from "../next.config";

describe("OWASP Top 10 Security Controls", () => {
  it("hashes and verifies passwords with bcrypt", async () => {
    const hash = await hashPassword("SuperSecretUFC2026!");
    expect(hash).not.toBe("SuperSecretUFC2026!");
    expect(await verifyPassword("SuperSecretUFC2026!", hash)).toBe(true);
    expect(await verifyPassword("WrongPassword", hash)).toBe(false);
  });

  it("generates high-entropy unique invite codes", () => {
    const codes = new Set(Array.from({ length: 50 }, () => generateInviteCode()));
    expect(codes.size).toBe(50);
    for (const c of codes) {
      expect(c).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    }
  });

  it("sanitizes XSS angle brackets in user-supplied league and profile names", () => {
    expect(sanitizeText("<script>alert(1)</script>Octagon Club")).toBe(
      "scriptalert(1)/scriptOctagon Club"
    );
    const parsed = createLeagueSchema.parse({
      name: "  <b>UFC Friends</b>  ",
      description: "<img src=x onerror=alert(1)>",
    });
    expect(parsed.name).not.toContain("<");
    expect(parsed.description).not.toContain("<");
  });

  it("rejects weak passwords and invalid prediction payloads via Zod", () => {
    expect(
      registerSchema.safeParse({
        email: "test@example.com",
        username: "ok_user",
        displayName: "Test User",
        password: "123",
      }).success
    ).toBe(false);

    expect(
      predictionUpsertSchema.safeParse({
        boutId: "not-a-uuid",
        predictedWinnerId: "11111111-1111-4111-8111-111111111111",
        predictedMethod: "FLYING_KNEE",
        predictedRound: 9,
      }).success
    ).toBe(false);
  });

  it("enforces sliding-window rate limiting", () => {
    const key = `test-rl-${Date.now()}`;
    expect(checkRateLimit({ key, limit: 2, windowMs: 10_000 }).allowed).toBe(
      true
    );
    expect(checkRateLimit({ key, limit: 2, windowMs: 10_000 }).allowed).toBe(
      true
    );
    const third = checkRateLimit({ key, limit: 2, windowMs: 10_000 });
    expect(third.allowed).toBe(false);
    expect(third.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("blocks cross-origin mutating requests (CSRF origin check)", () => {
    const sameOriginReq = new Request("https://octagonpick.vercel.app/api/predictions", {
      method: "POST",
      headers: {
        origin: "https://octagonpick.vercel.app",
        host: "octagonpick.vercel.app",
      },
    });
    expect(verifyOrigin(sameOriginReq)).toBe(true);

    const crossOriginReq = new Request("https://octagonpick.vercel.app/api/predictions", {
      method: "POST",
      headers: {
        origin: "https://evil-attacker.example",
        host: "octagonpick.vercel.app",
      },
    });
    expect(verifyOrigin(crossOriginReq)).toBe(false);
  });

  it("configures hardened OWASP HTTP security headers in next.config.ts", async () => {
    const rules = await nextConfig.headers!();
    const headerKeys = new Set(rules[0].headers.map((h) => h.key));
    expect(headerKeys.has("Content-Security-Policy")).toBe(true);
    expect(headerKeys.has("X-Frame-Options")).toBe(true);
    expect(headerKeys.has("X-Content-Type-Options")).toBe(true);
    expect(headerKeys.has("Referrer-Policy")).toBe(true);
    expect(headerKeys.has("Strict-Transport-Security")).toBe(true);
  });
});
