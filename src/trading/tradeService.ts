import { db } from "@/db";
import { mistakes, lessons, trades, tradeReviews } from "@/db/schema";
import { and, desc, eq, gte } from "drizzle-orm";
import { calculateRisk } from "@/lib/risk";
import { createMemory } from "@/memory/memoryService";

export interface CreateTradePlanInput {
  userId: number;
  symbol: string;
  direction: "BUY" | "SELL";
  entryPrice: number;
  stopLoss: number;
  takeProfit?: number | null;
  setupName?: string;
  timeframe?: string;
  session?: "ASIA" | "LONDON" | "NEW_YORK" | "LONDON_NY_OVERLAP" | "OTHER";
  accountBalance: number;
  riskPercent: number;
  reasonForEntry?: string;
  emotionalStateBefore?: string;
  marketBias?: string;
  liquidityTarget?: string;
  liquiditySweep?: boolean;
  structureBreak?: boolean;
  mss?: boolean;
  fvg?: boolean;
  orderBlock?: boolean;
  inducement?: boolean;
  po3?: boolean;
  smt?: boolean;
  premiumDiscount?: "PREMIUM" | "DISCOUNT" | "EQUILIBRIUM" | "UNKNOWN";
  setupQuality?: number;
  screenshotUrl?: string;
  status?: "PLANNED" | "OPEN";
}

export async function createTrade(input: CreateTradePlanInput) {
  const risk = calculateRisk({
    accountBalance: input.accountBalance,
    riskPercent: input.riskPercent,
    entry: input.entryPrice,
    stopLoss: input.stopLoss,
    takeProfit: input.takeProfit,
    direction: input.direction,
  });

  const [trade] = await db
    .insert(trades)
    .values({
      userId: input.userId,
      symbol: input.symbol.toUpperCase(),
      direction: input.direction,
      setupName: input.setupName,
      timeframe: input.timeframe,
      session: input.session ?? "OTHER",
      status: input.status ?? "PLANNED",
      entryPrice: String(input.entryPrice),
      stopLoss: String(input.stopLoss),
      takeProfit: input.takeProfit ? String(input.takeProfit) : null,
      positionSize: String(risk.suggestedPositionSize),
      riskAmount: String(risk.riskAmount),
      riskPercent: String(input.riskPercent),
      plannedRr: risk.plannedRR !== null ? String(risk.plannedRR) : null,
      reasonForEntry: input.reasonForEntry,
      emotionalStateBefore: input.emotionalStateBefore,
      marketBias: input.marketBias,
      liquidityTarget: input.liquidityTarget,
      liquiditySweep: input.liquiditySweep ?? false,
      structureBreak: input.structureBreak ?? false,
      mss: input.mss ?? false,
      fvg: input.fvg ?? false,
      orderBlock: input.orderBlock ?? false,
      inducement: input.inducement ?? false,
      po3: input.po3 ?? false,
      smt: input.smt ?? false,
      premiumDiscount: input.premiumDiscount ?? "UNKNOWN",
      setupQuality: input.setupQuality,
      screenshotUrl: input.screenshotUrl,
      result: "PENDING",
    })
    .returning();

  return { trade, risk };
}

export async function getTradesForUser(userId: number, limit = 500) {
  return db.select().from(trades).where(eq(trades.userId, userId)).orderBy(desc(trades.createdAt)).limit(limit);
}

export async function getOpenAndPlannedTrades(userId: number) {
  const rows = await db.select().from(trades).where(eq(trades.userId, userId));
  return rows.filter((t) => t.status === "PLANNED" || t.status === "OPEN");
}

export async function getTradeById(tradeId: number) {
  const rows = await db.select().from(trades).where(eq(trades.id, tradeId));
  return rows[0] ?? null;
}

export async function getTodaysTrades(userId: number) {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  return db
    .select()
    .from(trades)
    .where(and(eq(trades.userId, userId), gte(trades.createdAt, startOfDay)))
    .orderBy(desc(trades.createdAt));
}

export interface CloseTradeInput {
  tradeId: number;
  actualExit: number;
  reasonForExit?: string;
  emotionalStateAfter?: string;
  mistakesList?: string[];
  lessonsList?: string[];
}

/**
 * Closes a trade, computes deterministic PnL/result, then runs the
 * controlled post-trade learning loop (statistics update + memory/mistake
 * extraction). This NEVER modifies source code — only database rows.
 */
export async function closeTrade(input: CloseTradeInput) {
  const trade = await getTradeById(input.tradeId);
  if (!trade) throw new Error("Trade not found");

  const entry = Number(trade.entryPrice);
  const size = Number(trade.positionSize ?? 0);
  const direction = trade.direction;

  const priceDelta = direction === "BUY" ? input.actualExit - entry : entry - input.actualExit;
  const pnl = priceDelta * size;

  let result: "WIN" | "LOSS" | "BREAKEVEN" = "BREAKEVEN";
  if (pnl > 0.0001) result = "WIN";
  else if (pnl < -0.0001) result = "LOSS";

  const [updated] = await db
    .update(trades)
    .set({
      status: "CLOSED",
      actualExit: String(input.actualExit),
      pnl: String(Number(pnl.toFixed(2))),
      pnlPercent: String(Number((priceDelta / entry * 100).toFixed(3))),
      result,
      reasonForExit: input.reasonForExit,
      emotionalStateAfter: input.emotionalStateAfter,
      mistakes: input.mistakesList ?? [],
      lessons: input.lessonsList ?? [],
      closedAt: new Date(),
    })
    .where(eq(trades.id, trade.id))
    .returning();

  await runPostTradeLearningLoop(updated);

  return updated;
}

/**
 * CONTROLLED LEARNING LOOP (see docs/memory_system.md)
 * 1. Trade already saved (caller does this).
 * 2/3. Metrics already computed above.
 * 4. Compare outcome vs plan (RR planned vs realized) — recorded in review.
 * 5-6. Persist mistakes as structured rows (not just text).
 * 7. Update mistake occurrence counters (statistics).
 * 8. Create/update memory entries (subject to quality gate).
 * 9-10. Statistics/insights are recomputed on demand by the analytics
 *       service directly from the trades table (always fresh, never stale
 *       cached "learned" numbers used silently).
 */
async function runPostTradeLearningLoop(trade: typeof trades.$inferSelect) {
  const mistakeTexts = (trade.mistakes as string[] | null) ?? [];
  const lessonTexts = (trade.lessons as string[] | null) ?? [];

  for (const mistakeName of mistakeTexts) {
    const existing = await db
      .select()
      .from(mistakes)
      .where(and(eq(mistakes.userId, trade.userId), eq(mistakes.name, mistakeName)));

    if (existing[0]) {
      await db
        .update(mistakes)
        .set({
          occurrences: existing[0].occurrences + 1,
          totalCost: String(Number(existing[0].totalCost ?? 0) + Math.min(0, Number(trade.pnl ?? 0)) * -1),
          lastSeenAt: new Date(),
        })
        .where(eq(mistakes.id, existing[0].id));
    } else {
      await db.insert(mistakes).values({
        userId: trade.userId,
        name: mistakeName,
        occurrences: 1,
        totalCost: String(Math.min(0, Number(trade.pnl ?? 0)) * -1),
      });
    }

    await createMemory({
      userId: trade.userId,
      type: "MISTAKE_PATTERN",
      content: `Trade #${trade.id} (${trade.symbol}, ${trade.direction}) da xatolik: "${mistakeName}". Natija: ${trade.result}, PnL: ${trade.pnl}.`,
      importance: 6,
      confidence: 0.7,
      source: `trade:${trade.id}`,
    });
  }

  for (const lessonText of lessonTexts) {
    await db.insert(lessons).values({
      userId: trade.userId,
      content: lessonText,
      source: "trade_close",
      tradeId: trade.id,
    });

    await createMemory({
      userId: trade.userId,
      type: "TRADE_LESSON",
      content: lessonText,
      importance: 6,
      confidence: 0.7,
      source: `trade:${trade.id}`,
    });
  }

  if (trade.result === "WIN" && trade.setupName) {
    await createMemory({
      userId: trade.userId,
      type: "SUCCESS_PATTERN",
      content: `${trade.setupName} setup ${trade.session} sessiyasida ${trade.symbol} uchun natija: WIN (PnL ${trade.pnl}).`,
      importance: 4,
      confidence: 0.5,
      source: `trade:${trade.id}`,
    });
  }
}

export async function saveTradeReview(tradeId: number, review: {
  plannedVsActual?: string;
  setupValid?: boolean;
  executionValid?: boolean;
  emotionImpact?: string;
  riskRespected?: boolean;
  mistake?: string;
  lesson?: string;
  wouldRepeat?: boolean;
  aiGenerated?: boolean;
}) {
  const [saved] = await db
    .insert(tradeReviews)
    .values({ tradeId, ...review })
    .returning();
  return saved;
}

export async function getReviewsForTrade(tradeId: number) {
  return db.select().from(tradeReviews).where(eq(tradeReviews.tradeId, tradeId)).orderBy(desc(tradeReviews.createdAt));
}
