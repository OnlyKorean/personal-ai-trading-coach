import { NextRequest, NextResponse } from "next/server";
import { getOrCreateDefaultUser } from "@/trading/userService";
import { getStatisticsForUser } from "@/analytics/statsService";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const user = await getOrCreateDefaultUser();
  const from = req.nextUrl.searchParams.get("from");
  const to = req.nextUrl.searchParams.get("to");
  const stats = await getStatisticsForUser(user.id, {
    from: from ? new Date(from) : undefined,
    to: to ? new Date(to) : undefined,
  });
  return NextResponse.json({ stats });
}
