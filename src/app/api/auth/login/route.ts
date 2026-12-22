import { NextResponse } from "next/server";
import { eq, or } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { createSession, verifyOrigin, verifyPassword } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validation";

export async function POST(request: Request) {
  if (!verifyOrigin(request)) {
    return NextResponse.json({ error: "INVALID_ORIGIN" }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rl = checkRateLimit({
    key: `login:${ip}`,
    limit: 15,
    windowMs: 15 * 60 * 1000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "RATE_LIMITED", retryAfterSeconds: rl.retryAfterSeconds },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR" },
        { status: 400 }
      );
    }

    const { identifier, password } = parsed.data;
    const normalized = identifier.toLowerCase();
    const db = getDb();

    const [userRow] = await db
      .select()
      .from(users)
      .where(or(eq(users.email, normalized), eq(users.username, identifier)))
      .limit(1);

    if (!userRow) {
      return NextResponse.json(
        { error: "INVALID_CREDENTIALS" },
        { status: 401 }
      );
    }

    const ok = await verifyPassword(password, userRow.passwordHash);
    if (!ok) {
      return NextResponse.json(
        { error: "INVALID_CREDENTIALS" },
        { status: 401 }
      );
    }

    await createSession(userRow.id);

    return NextResponse.json({
      user: {
        id: userRow.id,
        email: userRow.email,
        username: userRow.username,
        displayName: userRow.displayName,
        role: userRow.role,
        preferredLocale: userRow.preferredLocale,
        preferredTheme: userRow.preferredTheme,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "INTERNAL_ERROR" }, { status: 500 });
  }
}
