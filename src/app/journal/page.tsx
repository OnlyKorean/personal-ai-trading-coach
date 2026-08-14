import Link from "next/link";
import { getOrCreateDefaultUser } from "@/trading/userService";
import { getTradesForUser } from "@/trading/tradeService";
import { ResultBadge, StatusBadge } from "@/components/Badge";

export const dynamic = "force-dynamic";

export default async function JournalPage() {
  const user = await getOrCreateDefaultUser();
  const trades = await getTradesForUser(user.id, 300);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-widest text-slate-500">Trading Journal</p>
          <h1 className="text-2xl font-semibold">Barcha tradelar ({trades.length})</h1>
        </div>
        <Link href="/journal/new" className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-medium text-black hover:bg-emerald-400">
          + Yangi trade
        </Link>
      </div>

      <div className="overflow-x-auto rounded-xl border border-white/5 bg-[#121826]">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/5 text-left text-xs uppercase text-slate-500">
              <th className="p-3">ID</th>
              <th className="p-3">Sana</th>
              <th className="p-3">Symbol</th>
              <th className="p-3">Setup</th>
              <th className="p-3">Session</th>
              <th className="p-3">Status</th>
              <th className="p-3">Natija</th>
              <th className="p-3 text-right">RR (plan)</th>
              <th className="p-3 text-right">PnL</th>
            </tr>
          </thead>
          <tbody>
            {trades.map((t) => (
              <tr key={t.id} className="border-b border-white/5 hover:bg-white/[0.02]">
                <td className="p-3">
                  <Link href={`/trades/${t.id}`} className="text-emerald-400 hover:underline">
                    #{t.id}
                  </Link>
                </td>
                <td className="p-3 text-slate-400">{new Date(t.createdAt).toLocaleDateString()}</td>
                <td className="p-3">{t.symbol} {t.direction}</td>
                <td className="p-3 text-slate-400">{t.setupName ?? "—"}</td>
                <td className="p-3 text-slate-400">{t.session}</td>
                <td className="p-3"><StatusBadge status={t.status} /></td>
                <td className="p-3"><ResultBadge result={t.result} /></td>
                <td className="p-3 text-right text-slate-400">{t.plannedRr ?? "—"}</td>
                <td className={`p-3 text-right ${Number(t.pnl ?? 0) > 0 ? "text-emerald-400" : Number(t.pnl ?? 0) < 0 ? "text-red-400" : "text-slate-400"}`}>
                  {t.pnl ?? "—"}
                </td>
              </tr>
            ))}
            {trades.length === 0 && (
              <tr>
                <td colSpan={9} className="p-6 text-center text-slate-500">
                  Hali trade yo&apos;q. &quot;+ Yangi trade&quot; tugmasini bosing.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
