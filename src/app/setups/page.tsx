import { getOrCreateDefaultUser } from "@/trading/userService";
import { getStatisticsForUser } from "@/analytics/statsService";

export const dynamic = "force-dynamic";

export default async function SetupsPage() {
  const user = await getOrCreateDefaultUser();
  const stats = await getStatisticsForUser(user.id);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-xs uppercase tracking-widest text-slate-500">Setups</p>
        <h1 className="text-2xl font-semibold">ICT/SMC setup performance</h1>
        <p className="mt-1 text-sm text-slate-500">Statistika faqat yopilgan tradelar asosida, real ma&apos;lumotdan hisoblanadi.</p>
      </div>

      <div className="overflow-x-auto rounded-xl border border-white/5 bg-[#121826]">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/5 text-left text-xs uppercase text-slate-500">
              <th className="p-3">Setup</th>
              <th className="p-3 text-right">Trades</th>
              <th className="p-3 text-right">Wins</th>
              <th className="p-3 text-right">Losses</th>
              <th className="p-3 text-right">Win rate</th>
              <th className="p-3 text-right">Expectancy</th>
              <th className="p-3 text-right">Total PnL</th>
            </tr>
          </thead>
          <tbody>
            {stats.bySetup.map((s) => (
              <tr key={s.key} className="border-b border-white/5">
                <td className="p-3 font-medium text-slate-200">{s.key}</td>
                <td className="p-3 text-right text-slate-400">{s.trades}</td>
                <td className="p-3 text-right text-emerald-400">{s.wins}</td>
                <td className="p-3 text-right text-red-400">{s.losses}</td>
                <td className="p-3 text-right text-slate-400">{s.winRate}%</td>
                <td className={`p-3 text-right ${s.expectancy >= 0 ? "text-emerald-400" : "text-red-400"}`}>{s.expectancy}</td>
                <td className={`p-3 text-right ${s.totalPnl >= 0 ? "text-emerald-400" : "text-red-400"}`}>{s.totalPnl}</td>
              </tr>
            ))}
            {stats.bySetup.length === 0 && (
              <tr>
                <td colSpan={7} className="p-6 text-center text-slate-500">
                  Hali yopilgan trade yo&apos;q.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="rounded-xl border border-white/5 bg-[#121826] p-5 text-sm text-slate-400">
        <p>
          Eng yaxshi setup: <span className="font-medium text-emerald-400">{stats.bestSetup ?? "—"}</span> · Eng yomon:{" "}
          <span className="font-medium text-red-400">{stats.worstSetup ?? "—"}</span>
        </p>
      </div>
    </div>
  );
}
