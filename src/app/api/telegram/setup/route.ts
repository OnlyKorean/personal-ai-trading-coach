import { NextRequest, NextResponse } from "next/server";
import { setWebhook, isTelegramConfigured } from "@/telegram/sendMessage";

export const dynamic = "force-dynamic";

/**
 * Convenience endpoint to register the Telegram webhook once the app is
 * deployed to a public URL. Call:
 *   GET /api/telegram/setup?url=https://your-domain.com/api/telegram/webhook
 */
export async function GET(req: NextRequest) {
  if (!isTelegramConfigured()) {
    return NextResponse.json(
      { ok: false, error: "TELEGRAM_BOT_TOKEN not configured in environment" },
      { status: 400 },
    );
  }

  const url = req.nextUrl.searchParams.get("url");
  if (!url) {
    return NextResponse.json(
      { ok: false, error: "Provide ?url=https://your-domain.com/api/telegram/webhook" },
      { status: 400 },
    );
  }

  const result = await setWebhook(url);
  return NextResponse.json(result);
}
