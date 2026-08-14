import { notFound } from "next/navigation";
import { getTradeById, getReviewsForTrade } from "@/trading/tradeService";
import { ResultBadge, StatusBadge } from "@/components/Badge";
import CloseTradeForm from "./CloseTradeForm";

export const dynamic = "force-dynamic";

export default async function TradeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const trade = await getTradeById(Number(id));
  if (!trade) notFound();
  const reviews = await getReviewsForTrade(trade.id);

  const flagList = [
    ["Liquidity Sweep", trade.liquiditySweep],
    ["Structure Break", trade.structureBreak],
    ["MSS", trade.mss],
    ["FVG", trade.fvg],
    ["Order Block", trade.orderBlock],
    ["Inducement", trade.inducement],
    ["PO3", trade.po3],
    ["SMT", trade.smt],
  ].filter(([, v]) => v) as [string, boolean][];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs uppercase tracking-widest text-slate-500">Trade #{trade.id}</p>
          <h1 className="text-2xl font-semibold">
            {trade.symbol} {trade.direction}
          </h1>
        </div>
        <div className="flex gap-2">
          <StatusBadge status={trade.status} />
          <ResultBadge result={trade.result} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          <div className="grid grid-cols-2 gap-4 rounded-xl border border-white/5 bg-[#121826] p-5 text-sm sm:grid-cols-3">
            <Info label="Entry" value={trade.entryPrice} />
            <Info label="Stop loss" value={trade.stopLoss} />
            <Info label="Take profit" value={trade.takeProfit ?? "—"} />
            <Info label="Position size" value={trade.positionSize ?? "—"} />
            <Info label="Risk amount" value={trade.riskAmount ? `$${trade.riskAmount}` : "—"} />
            <Info label="Planned RR" value={trade.plannedRr ?? "—"} />
            <Info label="Setup" value={trade.setupName ?? "—"} />
            <Info label="Session" value={trade.session ?? "—"} />
            <Info label="Timeframe" value={trade.timeframe ?? "—"} />
            <Info label="Actual exit" value={trade.actualExit ?? "—"} />
            <Info label="PnL" value={trade.pnl ?? "—"} />
            <Info label="PnL %" value={trade.pnlPercent ?? "—"} />
          </div>

          {flagList.length > 0 && (
            <div className="rounded-xl border border-white/5 bg-[#121826] p-5">
              <p className="mb-2 text-xs uppercase text-slate-500">ICT/SMC belgilangan konseptlar</p>
              <div className="flex flex-wrap gap-2">
                {flagList.map(([label]) => (
                  <span key={label} className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs text-emerald-400">
                    {label}
                  </span>
                ))}
              </div>
            </div>
          )}

          {trade.reasonForEntry && (
            <div className="rounded-xl border border-white/5 bg-[#121826] p-5 text-sm">
              <p className="mb-1 text-xs uppercase text-slate-500">Kirish sababi</p>
              <p className="text-slate-300">{trade.reasonForEntry}</p>
            </div>
          )}

          {trade.status === "OPEN" && <CloseTradeForm tradeId={trade.id} />}

          {reviews.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-sm font-medium text-slate-300">Trade Review</h2>
              {reviews.map((r) => (
                <div key={r.id} className="whitespace-pre-wrap rounded-xl border border-white/5 bg-[#121826] p-5 text-sm text-slate-300">
                  {r.plannedVsActual}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border border-white/5 bg-[#121826] p-5 text-sm">
            <p className="mb-2 text-xs uppercase text-slate-500">Mistakes</p>
            {(trade.mistakes as string[] | null)?.length ? (
              <ul className="list-inside list-disc space-y-1 text-red-400">
                {(trade.mistakes as string[]).map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            ) : (
              <p className="text-slate-500">—</p>
            )}
          </div>
          <div className="rounded-xl border border-white/5 bg-[#121826] p-5 text-sm">
            <p className="mb-2 text-xs uppercase text-slate-500">Lessons</p>
            {(trade.lessons as string[] | null)?.length ? (
              <ul className="list-inside list-disc space-y-1 text-emerald-400">
                {(trade.lessons as string[]).map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </ul>
            ) : (
              <p className="text-slate-500">—</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs text-slate-500">{label}</p>
      <p className="font-medium text-slate-200">{value}</p>
    </div>
  );
}
