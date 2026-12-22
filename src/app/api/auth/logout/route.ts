import { NextResponse } from "next/server";
import { destroySession, verifyOrigin } from "@/lib/auth";

export async function POST(request: Request) {
  if (!verifyOrigin(request)) {
    return NextResponse.json({ error: "INVALID_ORIGIN" }, { status: 403 });
  }
  await destroySession();
  return NextResponse.json({ ok: true });
}
