// ============================================================================
// TRADE STATISTICS ENGINE
// Deterministic, evidence-based analytics computed purely from stored trades.
// Never fabricates numbers — if there is no data, returns null/0 explicitly.
// ============================================================================

export interface StatTrade {
  id: number;
  symbol: string;
  session: string | null;
  setupName: string | null;
  timeframe: string | null;
  result: "WIN" | "LOSS" | "BREAKEVEN" | "PENDING" | null;
  pnl: number | null;
  plannedRr: number | null;
  setupQuality: number | null;
  createdAt: Date;
  closedAt: Date | null;
  mistakes: string[] | null;
}

export interface GroupPerformance {
  key: string;
  trades: number;
  wins: number;
  losses: number;
  winRate: number;
  totalPnl: number;
  expectancy: number;
}

export interface TradeStatistics {
  totalTrades: number;
  wins: number;
  losses: number;
  breakeven: number;
  pending: number;
  winRate: number | null;
  lossRate: number | null;
  averageRR: number | null;
  averageWin: number | null;
  averageLoss: number | null;
  expectancy: number | null;
  profitFactor: number | null;
  grossProfit: number;
  grossLoss: number;
  netPnl: number;
  maxDrawdown: number;
  currentStreak: { type: "WIN" | "LOSS" | "NONE"; count: number };
  longestWinStreak: number;
  longestLossStreak: number;
  averageHoldingTimeMinutes: number | null;
  bySymbol: GroupPerformance[];
  bySession: GroupPerformance[];
  byTimeframe: GroupPerformance[];
  bySetup: GroupPerformance[];
  byWeekday: GroupPerformance[];
  byHour: GroupPerformance[];
  bySetupQualityBucket: GroupPerformance[];
  bestSymbol: string | null;
  worstSymbol: string | null;
  bestSession: string | null;
  worstSession: string | null;
  bestSetup: string | null;
  worstSetup: string | null;
  topMistakes: { name: string; occurrences: number }[];
}

function emptyGroup(key: string): GroupPerformance {
  return { key, trades: 0, wins: 0, losses: 0, winRate: 0, totalPnl: 0, expectancy: 0 };
}

function pushToGroup(map: Map<string, GroupPerformance>, key: string, t: StatTrade) {
  if (!map.has(key)) map.set(key, emptyGroup(key));
  const g = map.get(key)!;
  g.trades += 1;
  if (t.result === "WIN") g.wins += 1;
  if (t.result === "LOSS") g.losses += 1;
  g.totalPnl += t.pnl ?? 0;
}

function finalizeGroups(map: Map<string, GroupPerformance>): GroupPerformance[] {
  return Array.from(map.values())
    .map((g) => ({
      ...g,
      winRate: g.trades > 0 ? Number(((g.wins / g.trades) * 100).toFixed(2)) : 0,
      expectancy: g.trades > 0 ? Number((g.totalPnl / g.trades).toFixed(2)) : 0,
      totalPnl: Number(g.totalPnl.toFixed(2)),
    }))
    .sort((a, b) => b.trades - a.trades);
}

const WEEKDAYS = ["Yakshanba", "Dushanba", "Seshanba", "Chorshanba", "Payshanba", "Juma", "Shanba"];

export function computeStatistics(trades: StatTrade[]): TradeStatistics {
  const closed = trades.filter((t) => t.result === "WIN" || t.result === "LOSS" || t.result === "BREAKEVEN");
  const wins = closed.filter((t) => t.result === "WIN");
  const losses = closed.filter((t) => t.result === "LOSS");
  const breakeven = closed.filter((t) => t.result === "BREAKEVEN");
  const pending = trades.filter((t) => t.result === "PENDING" || t.result === null);

  const grossProfit = wins.reduce((s, t) => s + Math.max(t.pnl ?? 0, 0), 0);
  const grossLoss = Math.abs(losses.reduce((s, t) => s + Math.min(t.pnl ?? 0, 0), 0));
  const netPnl = closed.reduce((s, t) => s + (t.pnl ?? 0), 0);

  const winRate = closed.length > 0 ? (wins.length / closed.length) * 100 : null;
  const lossRate = closed.length > 0 ? (losses.length / closed.length) * 100 : null;

  const rrValues = closed.map((t) => t.plannedRr).filter((v): v is number => v !== null && v !== undefined);
  const averageRR = rrValues.length > 0 ? rrValues.reduce((a, b) => a + b, 0) / rrValues.length : null;

  const averageWin = wins.length > 0 ? grossProfit / wins.length : null;
  const averageLoss = losses.length > 0 ? grossLoss / losses.length : null;

  const expectancy =
    closed.length > 0 && averageWin !== null && averageLoss !== null
      ? (winRate! / 100) * averageWin - (lossRate! / 100) * averageLoss
      : closed.length > 0
        ? netPnl / closed.length
        : null;

  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? Infinity : null;

  // Equity curve & drawdown (sorted by closedAt/createdAt)
  const sorted = [...closed].sort(
    (a, b) => (a.closedAt ?? a.createdAt).getTime() - (b.closedAt ?? b.createdAt).getTime(),
  );
  let equity = 0;
  let peak = 0;
  let maxDrawdown = 0;
  let currentStreakType: "WIN" | "LOSS" | "NONE" = "NONE";
  let currentStreakCount = 0;
  let longestWinStreak = 0;
  let longestLossStreak = 0;
  let runningWin = 0;
  let runningLoss = 0;

  for (const t of sorted) {
    equity += t.pnl ?? 0;
    if (equity > peak) peak = equity;
    const dd = peak - equity;
    if (dd > maxDrawdown) maxDrawdown = dd;

    if (t.result === "WIN") {
      runningWin += 1;
      runningLoss = 0;
      if (runningWin > longestWinStreak) longestWinStreak = runningWin;
    } else if (t.result === "LOSS") {
      runningLoss += 1;
      runningWin = 0;
      if (runningLoss > longestLossStreak) longestLossStreak = runningLoss;
    } else {
      runningWin = 0;
      runningLoss = 0;
    }
  }

  if (sorted.length > 0) {
    const last = sorted[sorted.length - 1];
    if (last.result === "WIN" || last.result === "LOSS") {
      currentStreakType = last.result;
      currentStreakCount = 1;
      for (let i = sorted.length - 2; i >= 0; i--) {
        if (sorted[i].result === currentStreakType) currentStreakCount += 1;
        else break;
      }
    }
  }

  const holdingTimes = closed
    .filter((t) => t.closedAt)
    .map((t) => (t.closedAt!.getTime() - t.createdAt.getTime()) / 60000);
  const averageHoldingTimeMinutes =
    holdingTimes.length > 0 ? Number((holdingTimes.reduce((a, b) => a + b, 0) / holdingTimes.length).toFixed(1)) : null;

  const bySymbolMap = new Map<string, GroupPerformance>();
  const bySessionMap = new Map<string, GroupPerformance>();
  const byTimeframeMap = new Map<string, GroupPerformance>();
  const bySetupMap = new Map<string, GroupPerformance>();
  const byWeekdayMap = new Map<string, GroupPerformance>();
  const byHourMap = new Map<string, GroupPerformance>();
  const byQualityMap = new Map<string, GroupPerformance>();
  const mistakeCounts = new Map<string, number>();

  for (const t of closed) {
    pushToGroup(bySymbolMap, t.symbol, t);
    pushToGroup(bySessionMap, t.session ?? "UNKNOWN", t);
    pushToGroup(byTimeframeMap, t.timeframe ?? "UNKNOWN", t);
    pushToGroup(bySetupMap, t.setupName ?? "UNKNOWN", t);
    pushToGroup(byWeekdayMap, WEEKDAYS[t.createdAt.getDay()], t);
    pushToGroup(byHourMap, `${t.createdAt.getHours()}:00`, t);
    const bucket =
      t.setupQuality === null || t.setupQuality === undefined
        ? "UNKNOWN"
        : t.setupQuality >= 80
          ? "80-100 (High)"
          : t.setupQuality >= 60
            ? "60-79 (Medium)"
            : "0-59 (Low)";
    pushToGroup(byQualityMap, bucket, t);

    for (const m of t.mistakes ?? []) {
      mistakeCounts.set(m, (mistakeCounts.get(m) ?? 0) + 1);
    }
  }

  const bySymbol = finalizeGroups(bySymbolMap);
  const bySession = finalizeGroups(bySessionMap);
  const byTimeframe = finalizeGroups(byTimeframeMap);
  const bySetup = finalizeGroups(bySetupMap);
  const byWeekday = finalizeGroups(byWeekdayMap);
  const byHour = finalizeGroups(byHourMap);
  const bySetupQualityBucket = finalizeGroups(byQualityMap);

  const rankByExpectancy = (groups: GroupPerformance[]) =>
    groups.filter((g) => g.trades >= 2).sort((a, b) => b.expectancy - a.expectancy);

  const symbolRanked = rankByExpectancy(bySymbol);
  const sessionRanked = rankByExpectancy(bySession);
  const setupRanked = rankByExpectancy(bySetup);

  const topMistakes = Array.from(mistakeCounts.entries())
    .map(([name, occurrences]) => ({ name, occurrences }))
    .sort((a, b) => b.occurrences - a.occurrences)
    .slice(0, 10);

  return {
    totalTrades: trades.length,
    wins: wins.length,
    losses: losses.length,
    breakeven: breakeven.length,
    pending: pending.length,
    winRate: winRate !== null ? Number(winRate.toFixed(2)) : null,
    lossRate: lossRate !== null ? Number(lossRate.toFixed(2)) : null,
    averageRR: averageRR !== null ? Number(averageRR.toFixed(2)) : null,
    averageWin: averageWin !== null ? Number(averageWin.toFixed(2)) : null,
    averageLoss: averageLoss !== null ? Number(averageLoss.toFixed(2)) : null,
    expectancy: expectancy !== null ? Number(expectancy.toFixed(2)) : null,
    profitFactor: profitFactor !== null ? (profitFactor === Infinity ? null : Number(profitFactor.toFixed(2))) : null,
    grossProfit: Number(grossProfit.toFixed(2)),
    grossLoss: Number(grossLoss.toFixed(2)),
    netPnl: Number(netPnl.toFixed(2)),
    maxDrawdown: Number(maxDrawdown.toFixed(2)),
    currentStreak: { type: currentStreakType, count: currentStreakCount },
    longestWinStreak,
    longestLossStreak,
    averageHoldingTimeMinutes,
    bySymbol,
    bySession,
    byTimeframe,
    bySetup,
    byWeekday,
    byHour,
    bySetupQualityBucket,
    bestSymbol: symbolRanked[0]?.key ?? null,
    worstSymbol: symbolRanked[symbolRanked.length - 1]?.key ?? null,
    bestSession: sessionRanked[0]?.key ?? null,
    worstSession: sessionRanked[sessionRanked.length - 1]?.key ?? null,
    bestSetup: setupRanked[0]?.key ?? null,
    worstSetup: setupRanked[setupRanked.length - 1]?.key ?? null,
    topMistakes,
  };
}

// ----------------------------------------------------------------------------
// Overtrading / revenge trading detection helpers (used by analytics + AI)
// ----------------------------------------------------------------------------

export function detectOvertrading(tradesPerDay: number[], threshold = 4): boolean {
  if (tradesPerDay.length === 0) return false;
  const avg = tradesPerDay.reduce((a, b) => a + b, 0) / tradesPerDay.length;
  return avg > threshold;
}

export function detectRevengeTradingWindow(
  trades: { createdAt: Date; result: string | null }[],
  windowMinutes = 15,
): number {
  let count = 0;
  for (let i = 1; i < trades.length; i++) {
    const prev = trades[i - 1];
    const curr = trades[i];
    if (prev.result === "LOSS") {
      const diffMin = (curr.createdAt.getTime() - prev.createdAt.getTime()) / 60000;
      if (diffMin >= 0 && diffMin <= windowMinutes) count += 1;
    }
  }
  return count;
}
