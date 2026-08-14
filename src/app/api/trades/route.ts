import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getOrCreateDefaultUser, getProfile } from "@/trading/userService";
import { createTrade, getTradesForUser } from "@/trading/tradeService";
import { RiskCalculationError } from "@/lib/risk";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getOrCreateDefaultUser();
  const trades = await getTradesForUser(user.id);
  return NextResponse.json({ trades });
}

const CreateTradeSchema = z.object({
  symbol: z.string().min(1),
  direction: z.enum(["BUY", "SELL"]),
  entryPrice: z.number(),
  stopLoss: z.number(),
  takeProfit: z.number().nullable().optional(),
  setupName: z.string().optional(),
  timeframe: z.string().optional(),
  session: z.enum(["ASIA", "LONDON", "NEW_YORK", "LONDON_NY_OVERLAP", "OTHER"]).optional(),
  riskPercent: z.number().optional(),
  reasonForEntry: z.string().optional(),
  emotionalStateBefore: z.string().optional(),
  marketBias: z.string().optional(),
  liquidityTarget: z.string().optional(),
  liquiditySweep: z.boolean().optional(),
  structureBreak: z.boolean().optional(),
  mss: z.boolean().optional(),
  fvg: z.boolean().optional(),
  orderBlock: z.boolean().optional(),
  inducement: z.boolean().optional(),
  po3: z.boolean().optional(),
  smt: z.boolean().optional(),
  premiumDiscount: z.enum(["PREMIUM", "DISCOUNT", "EQUILIBRIUM", "UNKNOWN"]).optional(),
  setupQuality: z.number().optional(),
  status: z.enum(["PLANNED", "OPEN"]).optional(),
});

export async function POST(req: NextRequest) {
  const user = await getOrCreateDefaultUser();
  const profile = await getProfile(user.id);
  const body = await req.json();
  const parsed = CreateTradeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const { trade, risk } = await createTrade({
      userId: user.id,
      accountBalance: Number(profile?.accountBalance ?? 1000),
      riskPercent: parsed.data.riskPercent ?? Number(profile?.riskPerTrade ?? 1),
      ...parsed.data,
    });
    return NextResponse.json({ trade, risk }, { status: 201 });
  } catch (err) {
    if (err instanceof RiskCalculationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error(err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
