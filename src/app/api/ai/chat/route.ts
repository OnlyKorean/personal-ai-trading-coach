import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getOrCreateDefaultUser } from "@/trading/userService";
import { coachChat, reviewJournalQuestion } from "@/ai/aiService";
import { retrieveRelevantMemories } from "@/memory/memoryService";
import { getTradesForUser } from "@/trading/tradeService";

export const dynamic = "force-dynamic";

const ChatSchema = z.object({ message: z.string().min(1) });

export async function POST(req: NextRequest) {
  const user = await getOrCreateDefaultUser();
  const body = await req.json();
  const parsed = ChatSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const memories = await retrieveRelevantMemories(user.id, parsed.data.message, 6);
  const recentTrades = await getTradesForUser(user.id, 15);
  const evidence = [
    `Relevant memories:\n${memories.map((m) => `- [${m.type}] ${m.content}`).join("\n") || "none"}`,
    `Recent trades:\n${recentTrades.map((t) => `#${t.id} ${t.symbol} ${t.direction} result=${t.result} pnl=${t.pnl}`).join("\n") || "none"}`,
  ].join("\n\n");

  const looksLikeReview = /xato|nega|stop|review|tahlil|nima uchun|revenge|overtrad|mistake|why/i.test(parsed.data.message);
  const result = looksLikeReview
    ? await reviewJournalQuestion(user.id, parsed.data.message, evidence)
    : await coachChat(user.id, parsed.data.message, evidence);

  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 200 });
  return NextResponse.json({ reply: result.data });
}
