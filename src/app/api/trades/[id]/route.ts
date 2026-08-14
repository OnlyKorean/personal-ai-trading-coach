import { NextRequest, NextResponse } from "next/server";
import { getTradeById } from "@/trading/tradeService";
import { getReviewsForTrade } from "@/trading/tradeService";

export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const trade = await getTradeById(Number(id));
  if (!trade) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const reviews = await getReviewsForTrade(trade.id);
  return NextResponse.json({ trade, reviews });
}
