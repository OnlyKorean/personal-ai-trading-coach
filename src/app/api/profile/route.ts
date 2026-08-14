import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { userProfiles } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getOrCreateDefaultUser, getProfile } from "@/trading/userService";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getOrCreateDefaultUser();
  const profile = await getProfile(user.id);
  return NextResponse.json({ user, profile });
}

export async function PUT(req: NextRequest) {
  const user = await getOrCreateDefaultUser();
  const body = await req.json();

  const allowedFields = [
    "preferredName",
    "experienceLevel",
    "broker",
    "accountType",
    "accountBalance",
    "baseCurrency",
    "markets",
    "favoriteSymbols",
    "tradingStrategy",
    "preferredSessions",
    "preferredTimeframes",
    "riskPerTrade",
    "maxDailyLoss",
    "maxTradesPerDay",
    "maxConsecutiveLosses",
    "tradingGoals",
    "notes",
  ];

  const updates: Record<string, unknown> = {};
  for (const key of allowedFields) {
    if (key in body) updates[key] = body[key];
  }
  updates.updatedAt = new Date();

  const [updated] = await db.update(userProfiles).set(updates).where(eq(userProfiles.userId, user.id)).returning();
  return NextResponse.json({ profile: updated });
}
