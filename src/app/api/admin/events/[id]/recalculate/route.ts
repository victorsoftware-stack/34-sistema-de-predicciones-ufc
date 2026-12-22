import { NextResponse } from "next/server";
import { getCurrentUser, verifyOrigin } from "@/lib/auth";
import { recalculateEventScores } from "@/lib/recalculate";

export async function POST(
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
    const result = await recalculateEventScores({
      eventId: id,
      actorUserId: user.id,
      reason: "MANUAL_ADMIN_RECALCULATION",
    });
    return NextResponse.json({ recalculation: result });
  } catch (err) {
    console.error("POST /api/admin/events/[id]/recalculate error:", err);
    return NextResponse.json({ error: "INTERNAL_ERROR" }, { status: 500 });
  }
}
