"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const SESSIONS = ["ASIA", "LONDON", "NEW_YORK", "LONDON_NY_OVERLAP", "OTHER"];

export default function DailyPlanForm() {
  const router = useRouter();
  const [session, setSession] = useState("LONDON");
  const [symbols, setSymbols] = useState("XAUUSD, EURUSD");
  const [htfBias, setHtfBias] = useState("");
  const [keyLevels, setKeyLevels] = useState("");
  const [liquidity, setLiquidity] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ plan?: { primaryScenario: string; alternativeScenario: string; invalidation: string; noTradeCondition: string }; aiError?: string | null } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await fetch("/api/daily-plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        session,
        symbols: symbols.split(",").map((s) => s.trim()).filter(Boolean),
        htfBias,
        keyLevels,
        liquidity,
      }),
    });
    const data = await res.json();
    setResult(data);
    setLoading(false);
    router.refresh();
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <form onSubmit={submit} className="space-y-3 rounded-xl border border-white/5 bg-[#121826] p-5">
        <label className="block">
          <span className="mb-1 block text-xs text-slate-500">Session</span>
          <select value={session} onChange={(e) => setSession(e.target.value)} className="input">
            {SESSIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-slate-500">Symbols (vergul bilan)</span>
          <input value={symbols} onChange={(e) => setSymbols(e.target.value)} className="input" />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-slate-500">HTF bias (sizning tahlilingiz)</span>
          <input value={htfBias} onChange={(e) => setHtfBias(e.target.value)} className="input" placeholder="masalan: Daily bullish, H4 discount" />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-slate-500">Key levels</span>
          <input value={keyLevels} onChange={(e) => setKeyLevels(e.target.value)} className="input" placeholder="masalan: 3320 support, 3360 resistance" />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-slate-500">Liquidity notes</span>
          <input value={liquidity} onChange={(e) => setLiquidity(e.target.value)} className="input" placeholder="masalan: BSL 3365 da, SSL 3310 da" />
        </label>
        <button disabled={loading} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-medium text-black hover:bg-emerald-400 disabled:opacity-50">
          {loading ? "Tuzilmoqda..." : "Kunlik reja tuzish"}
        </button>
      </form>

      <div className="rounded-xl border border-white/5 bg-[#121826] p-5 text-sm">
        <h3 className="mb-3 font-medium text-slate-300">Natija</h3>
        {!result && <p className="text-slate-500">Formani to&apos;ldiring va reja tuzing.</p>}
        {result?.plan && (
          <div className="space-y-2 text-slate-300">
            <p>
              <span className="text-emerald-400">PRIMARY SCENARIO:</span> {result.plan.primaryScenario}
            </p>
            <p>
              <span className="text-sky-400">ALTERNATIVE SCENARIO:</span> {result.plan.alternativeScenario}
            </p>
            <p>
              <span className="text-red-400">INVALIDATION:</span> {result.plan.invalidation}
            </p>
            <p>
              <span className="text-amber-400">NO-TRADE CONDITION:</span> {result.plan.noTradeCondition}
            </p>
          </div>
        )}
        {result?.aiError && <p className="mt-2 text-xs text-amber-400">{result.aiError}</p>}
      </div>
      <style jsx global>{`
        .input {
          width: 100%;
          background: #0b0f17;
          border: 1px solid #1f2937;
          border-radius: 0.5rem;
          padding: 0.5rem 0.75rem;
          font-size: 0.875rem;
          color: #e5e9f0;
        }
      `}</style>
    </div>
  );
}
