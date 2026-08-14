import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { closeTrade, saveTradeReview } from "@/trading/tradeService";
import { reviewJournalQuestion } from "@/ai/aiService";

export const dynamic = "force-dynamic";

const CloseSchema = z.object({
  actualExit: z.number(),
  reasonForExit: z.string().optional(),
  emotionalStateAfter: z.string().optional(),
  mistakesList: z.array(z.string()).optional(),
  lessonsList: z.array(z.string()).optional(),
});

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json();
  const parsed = CloseSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const tradeId = Number(id);
  const closed = await closeTrade({ tradeId, ...parsed.data });

  const review = await reviewJournalQuestion(
    closed.userId,
    "Ushbu yopilgan trade uchun TRADE REVIEW tuzib ber.",
    JSON.stringify(closed, null, 2),
  );

  let savedReview = null;
  if (review.ok) {
    savedReview = await saveTradeReview(tradeId, { plannedVsActual: review.data, aiGenerated: true });
  }

  return NextResponse.json({ trade: closed, review: review.ok ? review.data : null, aiError: review.ok ? null : review.error, savedReview });
}
