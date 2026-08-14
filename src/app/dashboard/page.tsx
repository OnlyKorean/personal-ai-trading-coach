import Link from "next/link";
import { getOrCreateDefaultUser, getProfile } from "@/trading/userService";
import { getTradesForUser } from "@/trading/tradeService";
import { getStatisticsForUser, getTopMistakesForUser } from "@/analytics/statsService";
import { listMemories } from "@/memory/memoryService";
import StatCard from "@/components/StatCard";
import EquityCurveChart, { type EquityPoint } from "@/components/EquityCurveChart";
import { ResultBadge, StatusBadge } from "@/components/Badge";
import AICoachChat from "@/components/AICoachChat";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getOrCreateDefaultUser();
  const profile = await getProfile(user.id);
  const trades = await getTradesForUser(user.id, 200);
  const stats = await getStatisticsForUser(user.id);
  const topMistakes = await getTopMistakesForUser(user.id, 5);
  const memories = await listMemories(user.id);

  const closedSorted = trades
    .filter((t) => t.result === "WIN" || t.result === "LOSS" || t.result === "BREAKEVEN")
    .sort((a, b) => (a.closedAt ?? a.createdAt).getTime() - (b.closedAt ?? b.createdAt).getTime());

  let equity = 0;
  const equityData: EquityPoint[] = closedSorted.map((t, idx) => {
    equity += Number(t.pnl ?? 0);
    return { index: idx, equity: Number(equity.toFixed(2)), label: `#${t.id}` };
  });

  const recentTrades = trades.slice(0, 8);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-widest text-slate-500">Xush kelibsiz</p>
          <h1 className="text-2xl font-semibold">{profile?.preferredName ?? "Trader"}, hisobingiz holati</h1>
        </div>
        <div className="flex gap-2">
          <Link href="/journal/new" className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-medium text-black hover:bg-emerald-400">
            + Yangi trade
          </Link>
          <Link href="/daily-plan" className="rounded-lg border border-white/10 px-4 py-2 text-sm text-slate-300 hover:bg-white/5">
            Kunlik reja
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label="Balans" value={`$${Number(profile?.accountBalance ?? 0).toLocaleString()}`} sub={profile?.baseCurrency ?? "USD"} />
        <StatCard
          label="Win rate"
          value={stats.winRate !== null ? `${stats.winRate}%` : "—"}
          sub={`${stats.wins}W / ${stats.losses}L / ${stats.breakeven}BE`}
          tone={stats.winRate !== null && stats.winRate >= 50 ? "positive" : "warning"}
        />
        <StatCard
          label="Expectancy / trade"
          value={stats.expectancy !== null ? `$${stats.expectancy}` : "—"}
          tone={stats.expectancy !== null && stats.expectancy >= 0 ? "positive" : "negative"}
        />
        <StatCard label="Max drawdown" value={`$${stats.maxDrawdown}`} tone={stats.maxDrawdown > 0 ? "warning" : "neutral"} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-xl border border-white/5 bg-[#121826] p-4">
          <h2 className="mb-2 text-sm font-medium text-slate-300">Equity Curve</h2>
          <EquityCurveChart data={equityData} />
        </div>
        <div className="rounded-xl border border-white/5 bg-[#121826] p-4">
          <h2 className="mb-3 text-sm font-medium text-slate-300">Joriy holat</h2>
          <ul className="space-y-2 text-sm text-slate-400">
            <li>
              Joriy streak: <span className="font-medium text-slate-200">{stats.currentStreak.type} x{stats.currentStreak.count}</span>
            </li>
            <li>
              Longest win streak: <span className="font-medium text-emerald-400">{stats.longestWinStreak}</span>
            </li>
            <li>
              Longest loss streak: <span className="font-medium text-red-400">{stats.longestLossStreak}</span>
            </li>
            <li>
              Profit factor: <span className="font-medium text-slate-200">{stats.profitFactor ?? "—"}</span>
            </li>
            <li>
              Eng yaxshi setup: <span className="font-medium text-slate-200">{stats.bestSetup ?? "—"}</span>
            </li>
            <li>
              Eng yaxshi session: <span className="font-medium text-slate-200">{stats.bestSession ?? "—"}</span>
            </li>
            <li>
              Saqlangan xotiralar: <span className="font-medium text-slate-200">{memories.length}</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-xl border border-white/5 bg-[#121826] p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-medium text-slate-300">So&apos;nggi tradelar</h2>
            <Link href="/journal" className="text-xs text-emerald-400 hover:underline">
              Barchasi →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase text-slate-500">
                  <th className="pb-2">ID</th>
                  <th className="pb-2">Symbol</th>
                  <th className="pb-2">Setup</th>
                  <th className="pb-2">Status</th>
                  <th className="pb-2">Natija</th>
                  <th className="pb-2 text-right">PnL</th>
                </tr>
              </thead>
              <tbody>
                {recentTrades.map((t) => (
                  <tr key={t.id} className="border-t border-white/5">
                    <td className="py-2">
                      <Link href={`/trades/${t.id}`} className="text-emerald-400 hover:underline">
                        #{t.id}
                      </Link>
                    </td>
                    <td className="py-2">{t.symbol} {t.direction}</td>
                    <td className="py-2 text-slate-400">{t.setupName ?? "—"}</td>
                    <td className="py-2"><StatusBadge status={t.status} /></td>
                    <td className="py-2"><ResultBadge result={t.result} /></td>
                    <td className={`py-2 text-right ${Number(t.pnl ?? 0) > 0 ? "text-emerald-400" : Number(t.pnl ?? 0) < 0 ? "text-red-400" : "text-slate-400"}`}>
                      {t.pnl ?? "—"}
                    </td>
                  </tr>
                ))}
                {recentTrades.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-500">
                      Hali trade yo&apos;q.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-white/5 bg-[#121826] p-4">
          <h2 className="mb-3 text-sm font-medium text-slate-300">Top xatolar</h2>
          {topMistakes.length === 0 ? (
            <p className="text-sm text-slate-500">Hozircha xato qayd etilmagan.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {topMistakes.map((m) => (
                <li key={m.id} className="flex items-center justify-between border-b border-white/5 pb-2">
                  <span className="text-slate-300">{m.name}</span>
                  <span className="text-xs text-slate-500">{m.occurrences}x</span>
                </li>
              ))}
            </ul>
          )}
          <Link href="/mistakes" className="mt-3 inline-block text-xs text-emerald-400 hover:underline">
            Barcha xatolarni ko&apos;rish →
          </Link>
        </div>
      </div>

      <AICoachChat />
    </div>
  );
}
