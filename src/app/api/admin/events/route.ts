import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { auditLogs, events, seasons, users } from "@/db/schema";
import { getCurrentUser, verifyOrigin } from "@/lib/auth";
import { adminEventCreateSchema } from "@/lib/validation";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }
  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  const db = getDb();
  const logs = await db
    .select({
      id: auditLogs.id,
      action: auditLogs.action,
      entityType: auditLogs.entityType,
      entityId: auditLogs.entityId,
      details: auditLogs.details,
      createdAt: auditLogs.createdAt,
      actorUsername: users.username,
    })
    .from(auditLogs)
    .leftJoin(users, eq(auditLogs.actorUserId, users.id))
    .orderBy(desc(auditLogs.createdAt))
    .limit(40);

  return NextResponse.json({ auditLogs: logs });
}

export async function POST(request: Request) {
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
    const body = await request.json();
    const parsed = adminEventCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const db = getDb();
    const [activeSeason] = await db
      .select()
      .from(seasons)
      .where(eq(seasons.isActive, true))
      .limit(1);

    if (!activeSeason) {
      return NextResponse.json(
        { error: "NO_ACTIVE_SEASON" },
        { status: 400 }
      );
    }

    const slug = parsed.data.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");

    const [created] = await db
      .insert(events)
      .values({
        seasonId: activeSeason.id,
        slug: `${slug}-${Date.now().toString(36).slice(-4)}`,
        name: parsed.data.name,
        shortName: parsed.data.shortName,
        eventType: parsed.data.eventType,
        venue: parsed.data.venue,
        city: parsed.data.city,
        country: parsed.data.country,
        bannerImage:
          parsed.data.eventType === "PPV"
            ? "/images/hero-octagon.jpg"
            : "/images/mma-gloves.jpg",
        eventDate: new Date(parsed.data.eventDate),
        locksAt: new Date(parsed.data.locksAt),
        status: "UPCOMING",
      })
      .returning();

    await db.insert(auditLogs).values({
      actorUserId: user.id,
      action: "CREATE_EVENT",
      entityType: "event",
      entityId: created.id,
      details: { name: created.name, locksAt: created.locksAt.toISOString() },
    });

    return NextResponse.json({ event: created }, { status: 201 });
  } catch (err) {
    console.error("POST /api/admin/events error:", err);
    return NextResponse.json({ error: "INTERNAL_ERROR" }, { status: 500 });
  }
}
