import { db } from "@/db";
import { sql } from "drizzle-orm";
import { isTelegramConfigured } from "@/telegram/sendMessage";
import { getAIProvider } from "@/ai/openaiProvider";

export const dynamic = "force-dynamic";

export async function GET() {
  let dbOk = false;
  try {
    await db.execute(sql`select 1`);
    dbOk = true;
  } catch {
    dbOk = false;
  }

  const telegramConfigured = isTelegramConfigured();
  const aiConfigured = getAIProvider().isConfigured();

  return Response.json({
    ok: dbOk,
    database: dbOk ? "connected" : "unreachable",
    telegramBot: telegramConfigured ? "configured" : "NOT CONFIGURED",
    aiProvider: aiConfigured ? "configured (openai)" : "NOT CONFIGURED",
    liveMarketData: "NOT CONFIGURED",
  });
}
