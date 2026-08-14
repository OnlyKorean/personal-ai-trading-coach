import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { calculateRisk, RiskCalculationError } from "@/lib/risk";

export const dynamic = "force-dynamic";

const RiskSchema = z.object({
  accountBalance: z.number(),
  riskPercent: z.number(),
  entry: z.number(),
  stopLoss: z.number(),
  takeProfit: z.number().nullable().optional(),
  direction: z.enum(["BUY", "SELL"]),
});

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = RiskSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  try {
    const result = calculateRisk(parsed.data);
    return NextResponse.json({ result });
  } catch (err) {
    if (err instanceof RiskCalculationError) return NextResponse.json({ error: err.message }, { status: 400 });
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
