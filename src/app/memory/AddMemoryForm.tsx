"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const TYPES = [
  "TRADING_RULE",
  "PREFERENCE",
  "TRADE_LESSON",
  "MISTAKE_PATTERN",
  "SUCCESS_PATTERN",
  "STRATEGY_INSIGHT",
  "CONVERSATION_SUMMARY",
];

export default function AddMemoryForm() {
  const router = useRouter();
  const [type, setType] = useState(TYPES[0]);
  const [content, setContent] = useState("");
  const [importance, setImportance] = useState(7);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    const res = await fetch("/api/memory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, content, importance, confidence: 0.9, source: "dashboard" }),
    });
    const data = await res.json();
    setMessage(data.skipped ? "Ahamiyati past deb topildi, saqlanmadi." : data.deduplicated ? "Shunga o'xshash xotira allaqachon bor edi, yangilandi." : "Saqlandi.");
    setContent("");
    setLoading(false);
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-white/5 bg-[#121826] p-5">
      <h3 className="text-sm font-medium text-slate-300">Yangi xotira / qoida qo&apos;shish</h3>
      <select value={type} onChange={(e) => setType(e.target.value)} className="input">
        {TYPES.map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
      </select>
      <textarea required value={content} onChange={(e) => setContent(e.target.value)} placeholder="Masalan: London sessiyasida MSS tasdiqlanmaguncha kirmayman." className="input min-h-20" />
      <label className="block text-xs text-slate-500">
        Ahamiyat (1-10): {importance}
        <input type="range" min={1} max={10} value={importance} onChange={(e) => setImportance(Number(e.target.value))} className="w-full" />
      </label>
      <button disabled={loading} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-medium text-black hover:bg-emerald-400 disabled:opacity-50">
        {loading ? "Saqlanmoqda..." : "Saqlash"}
      </button>
      {message && <p className="text-xs text-slate-400">{message}</p>}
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
