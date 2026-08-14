import { db } from "@/db";
import { dailyPlans, weeklyReviews } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { generateDailyPlan, generateWeeklyReview } from "@/ai/aiService";
import { getStatisticsForUser } from "@/analytics/statsService";
import { retrieveRelevantMemories, createMemory } from "@/memory/memoryService";
import { getProfile } from "./userService";

export interface DailyPlanInput {
  userId: number;
  planDate: string; // YYYY-MM-DD
  session: "ASIA" | "LONDON" | "NEW_YORK" | "LONDON_NY_OVERLAP" | "OTHER";
  symbols: string[];
  htfBias?: string;
  keyLevels?: string;
  liquidity?: string;
}

export async function createDailyPlan(input: DailyPlanInput) {
  const profile = await getProfile(input.userId);
  const memories = await retrieveRelevantMemories(input.userId, `daily plan ${input.symbols.join(",")} ${input.session}`, 6);

  const contextText = [
    `Session: ${input.session}`,
    `Symbols: ${input.symbols.join(", ")}`,
    `HTF bias (user input): ${input.htfBias ?? "not provided"}`,
    `Key levels (user input): ${input.keyLevels ?? "not provided"}`,
    `Liquidity notes (user input): ${input.liquidity ?? "not provided"}`,
    `Risk per trade: ${profile?.riskPerTrade ?? "unknown"}%`,
    `Max trades/day: ${profile?.maxTradesPerDay ?? "unknown"}`,
    `Max daily loss: ${profile?.maxDailyLoss ?? "unknown"}%`,
    `Relevant memories:\n${memories.map((m) => `- [${m.type}] ${m.content}`).join("\n") || "none"}`,
  ].join("\n");

  const ai = await generateDailyPlan(input.userId, contextText);

  const [plan] = await db
    .insert(dailyPlans)
    .values({
      userId: input.userId,
      planDate: input.planDate,
      session: input.session,
      symbols: input.symbols,
      htfBias: input.htfBias,
      keyLevels: input.keyLevels,
      liquidity: input.liquidity,
      primaryScenario: ai.ok ? ai.data.primary_scenario : "AI mavjud emas — qo'lda to'ldiring.",
      alternativeScenario: ai.ok ? ai.data.alternative_scenario : "",
      invalidation: ai.ok ? ai.data.invalidation : "",
      noTradeCondition: ai.ok ? ai.data.no_trade_condition : "",
      riskLimits: {
        riskPerTrade: profile?.riskPerTrade,
        maxTradesPerDay: profile?.maxTradesPerDay,
        maxDailyLoss: profile?.maxDailyLoss,
        reminders: ai.ok ? ai.data.risk_reminders : [],
      },
    })
    .returning();

  return { plan, aiOk: ai.ok, aiError: ai.ok ? null : ai.error };
}

export async function getLatestDailyPlan(userId: number) {
  const rows = await db.select().from(dailyPlans).where(eq(dailyPlans.userId, userId)).orderBy(desc(dailyPlans.createdAt)).limit(1);
  return rows[0] ?? null;
}

export async function listDailyPlans(userId: number, limit = 30) {
  return db.select().from(dailyPlans).where(eq(dailyPlans.userId, userId)).orderBy(desc(dailyPlans.createdAt)).limit(limit);
}

export async function createWeeklyReview(userId: number, weekStart: string, weekEnd: string) {
  const stats = await getStatisticsForUser(userId, { from: new Date(weekStart), to: new Date(weekEnd) });

  const statsContext = JSON.stringify(stats, null, 2);
  const ai = await generateWeeklyReview(userId, statsContext);

  const summary = {
    stats,
    ai: ai.ok ? ai.data : null,
    aiError: ai.ok ? null : ai.error,
  };

  const [review] = await db
    .insert(weeklyReviews)
    .values({ userId, weekStart, weekEnd, summary })
    .returning();

  if (ai.ok) {
    await createMemory({
      userId,
      type: "WEEKLY_REVIEW",
      content: `Hafta (${weekStart} - ${weekEnd}) xulosasi: ${ai.data.performance_summary}. Keyingi hafta fokus: ${ai.data.next_week_focus.join("; ")}`,
      importance: 7,
      confidence: 0.8,
      source: "weekly_review",
    });
  }

  return review;
}

export async function listWeeklyReviews(userId: number, limit = 12) {
  return db.select().from(weeklyReviews).where(eq(weeklyReviews.userId, userId)).orderBy(desc(weeklyReviews.createdAt)).limit(limit);
}
