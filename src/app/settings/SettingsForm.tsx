"use client";

import { useState } from "react";

interface Profile {
  preferredName: string;
  experienceLevel: string | null;
  broker: string | null;
  accountBalance: string | null;
  baseCurrency: string | null;
  riskPerTrade: string | null;
  maxDailyLoss: string | null;
  maxTradesPerDay: number | null;
  maxConsecutiveLosses: number | null;
  tradingGoals: string | null;
  markets: string[] | null;
}

export default function SettingsForm({ profile }: { profile: Profile }) {
  const [form, setForm] = useState({
    preferredName: profile.preferredName,
    experienceLevel: profile.experienceLevel ?? "intermediate",
    broker: profile.broker ?? "",
    accountBalance: profile.accountBalance ?? "0",
    baseCurrency: profile.baseCurrency ?? "USD",
    riskPerTrade: profile.riskPerTrade ?? "1",
    maxDailyLoss: profile.maxDailyLoss ?? "3",
    maxTradesPerDay: String(profile.maxTradesPerDay ?? 5),
    maxConsecutiveLosses: String(profile.maxConsecutiveLosses ?? 3),
    tradingGoals: profile.tradingGoals ?? "",
    markets: (profile.markets ?? []).join(", "),
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  function update<K extends keyof typeof form>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
    setSaved(false);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    await fetch("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        preferredName: form.preferredName,
        experienceLevel: form.experienceLevel,
        broker: form.broker,
        accountBalance: form.accountBalance,
        baseCurrency: form.baseCurrency,
        riskPerTrade: form.riskPerTrade,
        maxDailyLoss: form.maxDailyLoss,
        maxTradesPerDay: Number(form.maxTradesPerDay),
        maxConsecutiveLosses: Number(form.maxConsecutiveLosses),
        tradingGoals: form.tradingGoals,
        markets: form.markets.split(",").map((s) => s.trim()).filter(Boolean),
      }),
    });
    setSaving(false);
    setSaved(true);
  }

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-4 rounded-xl border border-white/5 bg-[#121826] p-5 sm:grid-cols-2">
      <Field label="Ism">
        <input className="input" value={form.preferredName} onChange={(e) => update("preferredName", e.target.value)} />
      </Field>
      <Field label="Tajriba darajasi">
        <select className="input" value={form.experienceLevel} onChange={(e) => update("experienceLevel", e.target.value)}>
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
        </select>
      </Field>
      <Field label="Broker">
        <input className="input" value={form.broker} onChange={(e) => update("broker", e.target.value)} />
      </Field>
      <Field label="Balans">
        <input className="input" type="number" step="any" value={form.accountBalance} onChange={(e) => update("accountBalance", e.target.value)} />
      </Field>
      <Field label="Base currency">
        <input className="input" value={form.baseCurrency} onChange={(e) => update("baseCurrency", e.target.value)} />
      </Field>
      <Field label="Risk / trade (%)">
        <input className="input" type="number" step="any" value={form.riskPerTrade} onChange={(e) => update("riskPerTrade", e.target.value)} />
      </Field>
      <Field label="Max kunlik loss (%)">
        <input className="input" type="number" step="any" value={form.maxDailyLoss} onChange={(e) => update("maxDailyLoss", e.target.value)} />
      </Field>
      <Field label="Max trade/kun">
        <input className="input" type="number" value={form.maxTradesPerDay} onChange={(e) => update("maxTradesPerDay", e.target.value)} />
      </Field>
      <Field label="Max ketma-ket loss">
        <input className="input" type="number" value={form.maxConsecutiveLosses} onChange={(e) => update("maxConsecutiveLosses", e.target.value)} />
      </Field>
      <Field label="Bozorlar (vergul bilan)">
        <input className="input" value={form.markets} onChange={(e) => update("markets", e.target.value)} />
      </Field>
      <div className="sm:col-span-2">
        <Field label="Trading maqsadlari">
          <textarea className="input min-h-20" value={form.tradingGoals} onChange={(e) => update("tradingGoals", e.target.value)} />
        </Field>
      </div>
      <div className="sm:col-span-2 flex items-center gap-3">
        <button disabled={saving} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-medium text-black hover:bg-emerald-400 disabled:opacity-50">
          {saving ? "Saqlanmoqda..." : "Saqlash"}
        </button>
        {saved && <span className="text-xs text-emerald-400">Saqlandi ✓</span>}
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
