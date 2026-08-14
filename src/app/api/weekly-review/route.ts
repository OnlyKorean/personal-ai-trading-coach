import { NextRequest, NextResponse } from "next/server";
import { getOrCreateDefaultUser } from "@/trading/userService";
import { createWeeklyReview, listWeeklyReviews } from "@/trading/planningService";
import { startOfWeekISO, endOfWeekISO } from "@/telegram/format";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getOrCreateDefaultUser();
  const reviews = await listWeeklyReviews(user.id);
  return NextResponse.json({ reviews });
}

export async function POST(req: NextRequest) {
  const user = await getOrCreateDefaultUser();
  const body = await req.json().catch(() => ({}));
  const weekStart = body.weekStart ?? startOfWeekISO();
  const weekEnd = body.weekEnd ?? endOfWeekISO();
  const review = await createWeeklyReview(user.id, weekStart, weekEnd);
  return NextResponse.json({ review }, { status: 201 });
}
