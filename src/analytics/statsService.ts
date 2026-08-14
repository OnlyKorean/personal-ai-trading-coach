import { db } from "@/db";
import { mistakes, trades } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { computeStatistics, type StatTrade } from "@/lib/statistics";

function toStatTrade(t: typeof trades.$inferSelect): StatTrade {
  return {
    id: t.id,
    symbol: t.symbol,
    session: t.session,
    setupName: t.setupName,
    timeframe: t.timeframe,
    result: t.result as StatTrade["result"],
    pnl: t.pnl !== null ? Number(t.pnl) : null,
    plannedRr: t.plannedRr !== null ? Number(t.plannedRr) : null,
    setupQuality: t.setupQuality,
    createdAt: t.createdAt,
    closedAt: t.closedAt,
    mistakes: t.mistakes as string[] | null,
  };
}

export async function getStatisticsForUser(userId: number, opts?: { from?: Date; to?: Date }) {
  const rows = await db.select().from(trades).where(eq(trades.userId, userId)).orderBy(desc(trades.createdAt));
  const filtered = rows.filter((t) => {
    if (opts?.from && t.createdAt < opts.from) return false;
    if (opts?.to && t.createdAt > opts.to) return false;
    return true;
  });
  return computeStatistics(filtered.map(toStatTrade));
}

export async function getTopMistakesForUser(userId: number, limit = 10) {
  return db
    .select()
    .from(mistakes)
    .where(eq(mistakes.userId, userId))
    .orderBy(desc(mistakes.occurrences))
    .limit(limit);
}
