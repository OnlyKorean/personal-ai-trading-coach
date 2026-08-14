import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getOrCreateDefaultUser } from "@/trading/userService";
import { createDailyPlan, listDailyPlans } from "@/trading/planningService";
import { todayISO } from "@/telegram/format";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getOrCreateDefaultUser();
  const plans = await listDailyPlans(user.id);
  return NextResponse.json({ plans });
}

const PlanSchema = z.object({
  planDate: z.string().optional(),
  session: z.enum(["ASIA", "LONDON", "NEW_YORK", "LONDON_NY_OVERLAP", "OTHER"]),
  symbols: z.array(z.string()),
  htfBias: z.string().optional(),
  keyLevels: z.string().optional(),
  liquidity: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const user = await getOrCreateDefaultUser();
  const body = await req.json();
  const parsed = PlanSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const result = await createDailyPlan({
    userId: user.id,
    planDate: parsed.data.planDate ?? todayISO(),
    session: parsed.data.session,
    symbols: parsed.data.symbols,
    htfBias: parsed.data.htfBias,
    keyLevels: parsed.data.keyLevels,
    liquidity: parsed.data.liquidity,
  });

  return NextResponse.json(result, { status: 201 });
}
