import { getOrCreateDefaultUser } from "@/trading/userService";
import { listWeeklyReviews } from "@/trading/planningService";
import GenerateWeeklyButton from "./GenerateWeeklyButton";

export const dynamic = "force-dynamic";

interface WeeklySummary {
  stats: { totalTrades: number; winRate: number | null; netPnl: number; expectancy: number | null };
  ai: {
    performance_summary: string;
    best_setup: string;
    worst_setup: string;
    top_mistakes: string[];
    best_session: string;
    risk_discipline: string;
    emotional_discipline: string;
    improvement_vs_previous_week: string;
    next_week_focus: string[];
    actionable_rules: string[];
  } | null;
  aiError: string | null;
}

export default async function ReportsPage() {
  const user = await getOrCreateDefaultUser();
  const reviews = await listWeeklyReviews(user.id);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-widest text-slate-500">Reports</p>
          <h1 className="text-2xl font-semibold">Haftalik / oylik hisobotlar</h1>
        </div>
        <GenerateWeeklyButton />
      </div>

      <div className="space-y-4">
        {reviews.map((r) => {
          const summary = r.summary as unknown as WeeklySummary;
          return (
            <div key={r.id} className="rounded-xl border border-white/5 bg-[#121826] p-5">
              <p className="mb-2 text-xs uppercase text-slate-500">
                {r.weekStart} — {r.weekEnd}
              </p>
              <div className="mb-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                <Stat label="Trades" value={String(summary.stats.totalTrades)} />
                <Stat label="Win rate" value={summary.stats.winRate !== null ? `${summary.stats.winRate}%` : "—"} />
                <Stat label="Net PnL" value={`$${summary.stats.netPnl}`} />
                <Stat label="Expectancy" value={summary.stats.expectancy !== null ? `$${summary.stats.expectancy}` : "—"} />
              </div>
              {summary.ai ? (
                <div className="space-y-2 text-sm text-slate-300">
                  <p>{summary.ai.performance_summary}</p>
                  <p>
                    <span className="text-slate-500">Eng yaxshi setup:</span> {summary.ai.best_setup} · <span className="text-slate-500">Eng yomon:</span>{" "}
                    {summary.ai.worst_setup}
                  </p>
                  {summary.ai.top_mistakes?.length > 0 && (
                    <p>
                      <span className="text-slate-500">Top xatolar:</span> {summary.ai.top_mistakes.join(", ")}
                    </p>
                  )}
                  <p>
                    <span className="text-slate-500">Keyingi hafta fokus:</span> {summary.ai.next_week_focus?.join("; ")}
                  </p>
                  <p>
                    <span className="text-slate-500">Qoidalar:</span> {summary.ai.actionable_rules?.join("; ")}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-amber-400">{summary.aiError}</p>
              )}
            </div>
          );
        })}
        {reviews.length === 0 && <p className="text-sm text-slate-500">Hozircha review yaratilmagan.</p>}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-black/20 p-2">
      <p className="text-[10px] uppercase text-slate-500">{label}</p>
      <p className="font-medium text-slate-200">{value}</p>
    </div>
  );
}
