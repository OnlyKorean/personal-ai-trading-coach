import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { setups } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getOrCreateDefaultUser } from "@/trading/userService";
import { getStatisticsForUser } from "@/analytics/statsService";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getOrCreateDefaultUser();
  const rows = await db.select().from(setups).where(eq(setups.userId, user.id));
  const stats = await getStatisticsForUser(user.id);
  return NextResponse.json({ setups: rows, performance: stats.bySetup });
}

export async function POST(req: NextRequest) {
  const user = await getOrCreateDefaultUser();
  const body = await req.json();
  const [created] = await db
    .insert(setups)
    .values({ userId: user.id, name: body.name, description: body.description, criteria: body.criteria ?? [] })
    .returning();
  return NextResponse.json({ setup: created }, { status: 201 });
}
