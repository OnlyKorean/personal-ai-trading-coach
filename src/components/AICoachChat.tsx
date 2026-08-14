"use client";

import { useState } from "react";

export default function AICoachChat() {
  const [message, setMessage] = useState("");
  const [history, setHistory] = useState<{ role: "user" | "assistant"; content: string }[]>([]);
  const [loading, setLoading] = useState(false);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim()) return;
    const userMsg = message;
    setHistory((h) => [...h, { role: "user", content: userMsg }]);
    setMessage("");
    setLoading(true);
    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: userMsg }),
      });
      const data = await res.json();
      setHistory((h) => [...h, { role: "assistant", content: data.reply ?? data.error ?? "Xatolik" }]);
    } catch (err) {
      setHistory((h) => [...h, { role: "assistant", content: String(err) }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-xl border border-white/5 bg-[#121826] p-5">
      <h2 className="mb-3 text-sm font-medium text-slate-300">AI Coach bilan suhbat</h2>
      <div className="mb-3 max-h-72 space-y-2 overflow-y-auto">
        {history.length === 0 && (
          <p className="text-sm text-slate-500">
            Masalan: &quot;Men nega ko&apos;p stop olyapman?&quot; yoki &quot;Qaysi setup eng yaxshi ishlayapti?&quot;
          </p>
        )}
        {history.map((m, i) => (
          <div key={i} className={`rounded-lg p-2.5 text-sm ${m.role === "user" ? "bg-emerald-500/10 text-emerald-200" : "bg-black/20 text-slate-300"}`}>
            <p className="mb-0.5 text-[10px] uppercase text-slate-500">{m.role === "user" ? "Siz" : "Coach"}</p>
            <p className="whitespace-pre-wrap">{m.content}</p>
          </div>
        ))}
        {loading && <p className="text-xs text-slate-500">Coach javob yozmoqda...</p>}
      </div>
      <form onSubmit={send} className="flex gap-2">
        <input
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Savolingizni yozing..."
          className="flex-1 rounded-lg border border-white/10 bg-[#0b0f17] px-3 py-2 text-sm text-slate-100 outline-none focus:border-emerald-500"
        />
        <button className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-medium text-black hover:bg-emerald-400">Yuborish</button>
      </form>
    </div>
  );
}
