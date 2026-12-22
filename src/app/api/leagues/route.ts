import { NextResponse } from "next/server";
import { eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { leagueMembers, leagues } from "@/db/schema";
import { generateInviteCode, getCurrentUser, verifyOrigin } from "@/lib/auth";
import { createLeagueSchema } from "@/lib/validation";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ leagues: [] });
  }

  const db = getDb();
  const memberships = await db
    .select()
    .from(leagueMembers)
    .where(eq(leagueMembers.userId, user.id));

  if (memberships.length === 0) {
    return NextResponse.json({ leagues: [] });
  }

  const leagueIds = memberships.map((m) => m.leagueId);
  const myLeagues = await db
    .select()
    .from(leagues)
    .where(inArray(leagues.id, leagueIds));

  const allMembers = await db
    .select({ leagueId: leagueMembers.leagueId })
    .from(leagueMembers)
    .where(inArray(leagueMembers.leagueId, leagueIds));

  const roleMap = new Map(memberships.map((m) => [m.leagueId, m.role]));

  const result = myLeagues.map((l) => ({
    ...l,
    myRole: roleMap.get(l.id) ?? "MEMBER",
    memberCount: allMembers.filter((m) => m.leagueId === l.id).length,
  }));

  return NextResponse.json({ leagues: result });
}

export async function POST(request: Request) {
  if (!verifyOrigin(request)) {
    return NextResponse.json({ error: "INVALID_ORIGIN" }, { status: 403 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = createLeagueSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const db = getDb();
    const inviteCode = generateInviteCode();

    const created = await db.transaction(async (tx) => {
      const [league] = await tx
        .insert(leagues)
        .values({
          name: parsed.data.name,
          description: parsed.data.description,
          inviteCode,
          ownerId: user.id,
          isPublic: parsed.data.isPublic,
        })
        .returning();

      await tx.insert(leagueMembers).values({
        leagueId: league.id,
        userId: user.id,
        role: "OWNER",
      });

      return league;
    });

    return NextResponse.json({ league: created }, { status: 201 });
  } catch (err) {
    console.error("POST /api/leagues error:", err);
    return NextResponse.json({ error: "INTERNAL_ERROR" }, { status: 500 });
  }
}
