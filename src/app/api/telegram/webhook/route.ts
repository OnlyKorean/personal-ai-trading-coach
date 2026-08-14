import { NextRequest, NextResponse } from "next/server";
import { handleTelegramUpdate } from "@/telegram/bot";

export const dynamic = "force-dynamic";

// Telegram will retry on non-2xx responses, so we always acknowledge (200)
// after attempting processing, and log errors instead of surfacing 5xx.
export async function POST(req: NextRequest) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (secret) {
    const headerSecret = req.headers.get("x-telegram-bot-api-secret-token");
    if (headerSecret !== secret) {
      return NextResponse.json({ ok: false, error: "invalid secret" }, { status: 401 });
    }
  }

  let update: unknown;
  try {
    update = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid json" }, { status: 400 });
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await handleTelegramUpdate(update as any);
  } catch (err) {
    console.error("[telegram webhook] processing error", err);
  }

  return NextResponse.json({ ok: true });
}

export async function GET() {
  return NextResponse.json({ ok: true, message: "Telegram webhook endpoint is alive. Use POST." });
}
