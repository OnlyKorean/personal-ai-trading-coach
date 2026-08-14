import { NextRequest, NextResponse } from "next/server";
import { getMarketDataProvider, LIVE_DATA_NOT_CONFIGURED_MESSAGE } from "@/market_data/provider";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const symbol = req.nextUrl.searchParams.get("symbol");
  if (!symbol) return NextResponse.json({ error: "symbol is required" }, { status: 400 });

  const provider = getMarketDataProvider();
  if (!provider.isConfigured()) {
    return NextResponse.json({ quote: null, message: LIVE_DATA_NOT_CONFIGURED_MESSAGE });
  }
  const quote = await provider.getQuote(symbol);
  return NextResponse.json({ quote, message: quote ? null : LIVE_DATA_NOT_CONFIGURED_MESSAGE });
}
