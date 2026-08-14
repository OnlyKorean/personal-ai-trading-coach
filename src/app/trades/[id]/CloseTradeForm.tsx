"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const COMMON_MISTAKES = [
  "Erta kirish (HTF tasdiqlanmasdan)",
  "Risk limitidan oshirib qo'ydim",
  "Revenge trading",
  "Overtrading",
  "Stop loss'ni ko'chirdim",
  "Rejasiz kirish",
  "News vaqtida trade",
];

export default function CloseTradeForm({ tradeId }: { tradeId: number }) {
  const router = useRouter();
  const [exit, setExit] = useState("");
  const [reasonForExit, setReasonForExit] = useState("");
  const [emotionalStateAfter, setEmotionalStateAfter] = useState("calm");
  const [selectedMistakes, setSelectedMistakes] = useState<string[]>([]);
  const [lesson, setLesson] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleMistake(m: string) {
    setSelectedMistakes((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/trades/${tradeId}/close`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actualExit: parseFloat(exit),
          reasonForExit,
          emotionalStateAfter,
          mistakesList: selectedMistakes,
          lessonsList: lesson ? [lesson] : [],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(JSON.stringify(data.error ?? data));
        return;
      }
      router.refresh();
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-xl border border-white/5 bg-[#121826] p-5">
      <h3 className="text-sm font-medium text-slate-300">Trade&apos;ni yopish</h3>
      <label className="block">
        <span className="mb-1 block text-xs text-slate-500">Exit narxi</span>
        <input required type="number" step="any" value={exit} onChange={(e) => setExit(e.target.value)} className="input" />
      </label>
      <label className="block">
        <span className="mb-1 block text-xs text-slate-500">Chiqish sababi</span>
        <textarea value={reasonForExit} onChange={(e) => setReasonForExit(e.target.value)} className="input min-h-16" />
      </label>
      <label className="block">
        <span className="mb-1 block text-xs text-slate-500">Hissiy holat (yopilgandan keyin)</span>
        <select value={emotionalStateAfter} onChange={(e) => setEmotionalStateAfter(e.target.value)} className="input">
          <option value="calm">Xotirjam</option>
          <option value="confident">Ishonchli</option>
          <option value="anxious">Xavotirli</option>
          <option value="frustrated">Asabiy</option>
          <option value="revenge">Revenge holatida</option>
        </select>
      </label>
      <div>
        <p className="mb-2 text-xs uppercase text-slate-500">Xatolar (agar bo&apos;lsa)</p>
        <div className="flex flex-wrap gap-2">
          {COMMON_MISTAKES.map((m) => (
            <button
              type="button"
              key={m}
              onClick={() => toggleMistake(m)}
              className={`rounded-full border px-3 py-1 text-xs ${
                selectedMistakes.includes(m) ? "border-red-500/40 bg-red-500/10 text-red-400" : "border-white/10 text-slate-400"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>
      <label className="block">
        <span className="mb-1 block text-xs text-slate-500">Dars (lesson)</span>
        <textarea value={lesson} onChange={(e) => setLesson(e.target.value)} className="input min-h-16" placeholder="Bu trade'dan nima o'rgandim?" />
      </label>
      <button disabled={loading} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-medium text-black hover:bg-emerald-400 disabled:opacity-50">
        {loading ? "Yopilmoqda..." : "Trade'ni yopish va review olish"}
      </button>
      {error && <p className="text-sm text-red-400">{error}</p>}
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
