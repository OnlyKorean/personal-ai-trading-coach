import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Placeholder for future TradingView alert webhook integration.
 * Requires TRADINGVIEW_WEBHOOK_SECRET to be set. Currently only logs and
 * stores nothing — no trades are ever created automatically from this
 * endpoint, by design (see docs/trading_logic.md — "no autonomous trading").
 */
export async function POST(req: NextRequest) {
  const secret = process.env.TRADINGVIEW_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json({ ok: false, error: "TRADINGVIEW_WEBHOOK_SECRET not configured" }, { status: 501 });
  }

  const providedSecret = req.nextUrl.searchParams.get("secret");
  if (providedSecret !== secret) {
    return NextResponse.json({ ok: false, error: "invalid secret" }, { status: 401 });
  }

  const payload = await req.json().catch(() => null);
  console.log("[tradingview webhook] received alert (not auto-traded):", payload);

  return NextResponse.json({
    ok: true,
    note: "Alert received and logged only. This system never auto-executes trades from webhooks.",
  });
}
