import { getOrCreateDefaultUser } from "@/trading/userService";
import { getStatisticsForUser } from "@/analytics/statsService";
import StatCard from "@/components/StatCard";
import type { GroupPerformance } from "@/lib/statistics";

export const dynamic = "force-dynamic";

function GroupTable({ title, groups }: { title: string; groups: GroupPerformance[] }) {
  return (
    <div className="rounded-xl border border-white/5 bg-[#121826] p-4">
      <h3 className="mb-3 text-sm font-medium text-slate-300">{title}</h3>
      <table className="w-full text-xs">
        <thead>
          <tr className="text-left text-slate-500">
            <th className="pb-2">Guruh</th>
            <th className="pb-2 text-right">Trades</th>
            <th className="pb-2 text-right">Win rate</th>
            <th className="pb-2 text-right">Expectancy</th>
            <th className="pb-2 text-right">Total PnL</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((g) => (
            <tr key={g.key} className="border-t border-white/5">
              <td className="py-1.5 text-slate-300">{g.key}</td>
              <td className="py-1.5 text-right text-slate-400">{g.trades}</td>
              <td className="py-1.5 text-right text-slate-400">{g.winRate}%</td>
              <td className={`py-1.5 text-right ${g.expectancy >= 0 ? "text-emerald-400" : "text-red-400"}`}>{g.expectancy}</td>
              <td className={`py-1.5 text-right ${g.totalPnl >= 0 ? "text-emerald-400" : "text-red-400"}`}>{g.totalPnl}</td>
            </tr>
          ))}
          {groups.length === 0 && (
            <tr>
              <td colSpan={5} className="py-4 text-center text-slate-500">
                Ma&apos;lumot yo&apos;q
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export default async function AnalyticsPage() {
  const user = await getOrCreateDefaultUser();
  const stats = await getStatisticsForUser(user.id);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-xs uppercase tracking-widest text-slate-500">Analytics</p>
        <h1 className="text-2xl font-semibold">To&apos;liq statistika (evidence-based)</h1>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label="Jami trade" value={String(stats.totalTrades)} />
        <StatCard label="Average RR" value={stats.averageRR !== null ? String(stats.averageRR) : "—"} />
        <StatCard label="Average win" value={stats.averageWin !== null ? `$${stats.averageWin}` : "—"} tone="positive" />
        <StatCard label="Average loss" value={stats.averageLoss !== null ? `$${stats.averageLoss}` : "—"} tone="negative" />
        <StatCard label="Gross profit" value={`$${stats.grossProfit}`} tone="positive" />
        <StatCard label="Gross loss" value={`$${stats.grossLoss}`} tone="negative" />
        <StatCard label="Net PnL" value={`$${stats.netPnl}`} tone={stats.netPnl >= 0 ? "positive" : "negative"} />
        <StatCard label="Avg holding (min)" value={stats.averageHoldingTimeMinutes !== null ? String(stats.averageHoldingTimeMinutes) : "—"} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <GroupTable title="Symbol bo'yicha" groups={stats.bySymbol} />
        <GroupTable title="Session bo'yicha" groups={stats.bySession} />
        <GroupTable title="Setup bo'yicha" groups={stats.bySetup} />
        <GroupTable title="Timeframe bo'yicha" groups={stats.byTimeframe} />
        <GroupTable title="Hafta kuni bo'yicha" groups={stats.byWeekday} />
        <GroupTable title="Soat bo'yicha" groups={stats.byHour} />
        <GroupTable title="Setup Quality bucket bo'yicha" groups={stats.bySetupQualityBucket} />
      </div>
    </div>
  );
}
