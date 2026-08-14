export function Badge({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "positive" | "negative" | "warning" | "info" }) {
  const toneClass = {
    neutral: "bg-slate-500/10 text-slate-300 border-slate-500/20",
    positive: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    negative: "bg-red-500/10 text-red-400 border-red-500/20",
    warning: "bg-amber-500/10 text-amber-400 border-amber-500/20",
    info: "bg-sky-500/10 text-sky-400 border-sky-500/20",
  }[tone];

  return <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${toneClass}`}>{children}</span>;
}

export function ResultBadge({ result }: { result: string | null }) {
  if (!result || result === "PENDING") return <Badge tone="neutral">PENDING</Badge>;
  if (result === "WIN") return <Badge tone="positive">WIN</Badge>;
  if (result === "LOSS") return <Badge tone="negative">LOSS</Badge>;
  return <Badge tone="warning">BREAKEVEN</Badge>;
}

export function StatusBadge({ status }: { status: string }) {
  const tone = status === "OPEN" ? "info" : status === "PLANNED" ? "warning" : status === "CLOSED" ? "neutral" : "negative";
  return <Badge tone={tone as "info" | "warning" | "neutral" | "negative"}>{status}</Badge>;
}

export function ConfidenceBadge({ confidence }: { confidence: "LOW" | "MEDIUM" | "HIGH" | string }) {
  const tone = confidence === "HIGH" ? "positive" : confidence === "MEDIUM" ? "warning" : "negative";
  return <Badge tone={tone as "positive" | "warning" | "negative"}>{confidence}</Badge>;
}
