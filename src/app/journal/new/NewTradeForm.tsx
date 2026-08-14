"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const SETUPS = ["MSS + FVG", "MSS", "CHoCH", "BOS", "Order Block", "FVG", "Breaker", "PO3", "SMT"];
const SESSIONS = ["ASIA", "LONDON", "NEW_YORK", "LONDON_NY_OVERLAP", "OTHER"];

export default function NewTradeForm() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ risk?: { riskAmount: number; suggestedPositionSize: number; plannedRR: number | null; warnings: string[] } } | null>(null);

  const [form, setForm] = useState({
    symbol: "XAUUSD",
    direction: "BUY",
    entryPrice: "",
    stopLoss: "",
    takeProfit: "",
    setupName: SETUPS[0],
    timeframe: "M5",
    session: "LONDON",
    riskPercent: "1",
    reasonForEntry: "",
    marketBias: "bullish",
    liquiditySweep: false,
    structureBreak: false,
    mss: false,
    fvg: false,
    orderBlock: false,
    inducement: false,
    po3: false,
    smt: false,
  });

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/trades", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          symbol: form.symbol,
          direction: form.direction,
          entryPrice: parseFloat(form.entryPrice),
          stopLoss: parseFloat(form.stopLoss),
          takeProfit: form.takeProfit ? parseFloat(form.takeProfit) : null,
          setupName: form.setupName,
          timeframe: form.timeframe,
          session: form.session,
          riskPercent: parseFloat(form.riskPercent),
          reasonForEntry: form.reasonForEntry,
          marketBias: form.marketBias,
          liquiditySweep: form.liquiditySweep,
          structureBreak: form.structureBreak,
          mss: form.mss,
          fvg: form.fvg,
          orderBlock: form.orderBlock,
          inducement: form.inducement,
          po3: form.po3,
          smt: form.smt,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(JSON.stringify(data.error ?? data));
        setLoading(false);
        return;
      }
      setResult(data);
      setTimeout(() => router.push(`/trades/${data.trade.id}`), 900);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }

  const ictFlags: { key: keyof typeof form; label: string }[] = [
    { key: "liquiditySweep", label: "Liquidity Sweep" },
    { key: "structureBreak", label: "Structure Break" },
    { key: "mss", label: "MSS" },
    { key: "fvg", label: "FVG" },
    { key: "orderBlock", label: "Order Block" },
    { key: "inducement", label: "Inducement" },
    { key: "po3", label: "PO3" },
    { key: "smt", label: "SMT" },
  ];

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <div className="lg:col-span-2 space-y-4 rounded-xl border border-white/5 bg-[#121826] p-5">
        <div className="grid grid-cols-2 gap-4">
          <Field label="Symbol">
            <input className="input" value={form.symbol} onChange={(e) => update("symbol", e.target.value.toUpperCase())} />
          </Field>
          <Field label="Direction">
            <select className="input" value={form.direction} onChange={(e) => update("direction", e.target.value)}>
              <option value="BUY">BUY</option>
              <option value="SELL">SELL</option>
            </select>
          </Field>
          <Field label="Entry price">
            <input className="input" type="number" step="any" value={form.entryPrice} onChange={(e) => update("entryPrice", e.target.value)} required />
          </Field>
          <Field label="Stop loss">
            <input className="input" type="number" step="any" value={form.stopLoss} onChange={(e) => update("stopLoss", e.target.value)} required />
          </Field>
          <Field label="Take profit (optional)">
            <input className="input" type="number" step="any" value={form.takeProfit} onChange={(e) => update("takeProfit", e.target.value)} />
          </Field>
          <Field label="Risk % (account)">
            <input className="input" type="number" step="any" value={form.riskPercent} onChange={(e) => update("riskPercent", e.target.value)} />
          </Field>
          <Field label="Setup name">
            <select className="input" value={form.setupName} onChange={(e) => update("setupName", e.target.value)}>
              {SETUPS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Timeframe">
            <input className="input" value={form.timeframe} onChange={(e) => update("timeframe", e.target.value)} />
          </Field>
          <Field label="Session">
            <select className="input" value={form.session} onChange={(e) => update("session", e.target.value)}>
              {SESSIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Market bias">
            <select className="input" value={form.marketBias} onChange={(e) => update("marketBias", e.target.value)}>
              <option value="bullish">bullish</option>
              <option value="bearish">bearish</option>
              <option value="neutral">neutral</option>
            </select>
          </Field>
        </div>

        <Field label="Reason for entry">
          <textarea className="input min-h-20" value={form.reasonForEntry} onChange={(e) => update("reasonForEntry", e.target.value)} />
        </Field>

        <div>
          <p className="mb-2 text-xs uppercase tracking-wide text-slate-500">ICT/SMC belgilar (faqat aniq ko&apos;ringan narsani belgilang)</p>
          <div className="flex flex-wrap gap-3">
            {ictFlags.map((flag) => (
              <label key={flag.key} className="flex items-center gap-2 rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={form[flag.key] as boolean}
                  onChange={(e) => update(flag.key, e.target.checked as (typeof form)[typeof flag.key])}
                />
                {flag.label}
              </label>
            ))}
          </div>
        </div>

        <button disabled={loading} className="rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-medium text-black hover:bg-emerald-400 disabled:opacity-50">
          {loading ? "Yaratilmoqda..." : "Trade rejalashtirish"}
        </button>
        {error && <p className="text-sm text-red-400">{error}</p>}
      </div>

      <div className="rounded-xl border border-white/5 bg-[#121826] p-5 text-sm">
        <h3 className="mb-3 font-medium text-slate-300">Nima bo&apos;ladi?</h3>
        <p className="text-slate-500">
          Risk (position size, risk amount, planned RR) deterministik ravishda hisoblanadi. AI qo&apos;shimcha sifatida ICT setup&apos;ni tahlil qiladi, lekin
          hech qachon avtomatik order joylashtirilmaydi.
        </p>
        {result?.risk && (
          <div className="mt-4 space-y-1 rounded-lg bg-black/20 p-3 text-xs text-slate-300">
            <p>Risk amount: ${result.risk.riskAmount}</p>
            <p>Position size: {result.risk.suggestedPositionSize}</p>
            <p>Planned RR: {result.risk.plannedRR ?? "—"}</p>
            {result.risk.warnings?.map((w: string, i: number) => (
              <p key={i} className="text-amber-400">⚠️ {w}</p>
            ))}
          </div>
        )}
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
        .input:focus {
          outline: none;
          border-color: #22c55e;
        }
      `}</style>
    </form>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs text-slate-500">{label}</span>
      {children}
    </label>
  );
}
