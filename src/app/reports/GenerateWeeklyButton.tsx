"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function GenerateWeeklyButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function generate() {
    setLoading(true);
    await fetch("/api/weekly-review", { method: "POST" });
    setLoading(false);
    router.refresh();
  }

  return (
    <button onClick={generate} disabled={loading} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-medium text-black hover:bg-emerald-400 disabled:opacity-50">
      {loading ? "Tuzilmoqda..." : "Joriy hafta uchun review yaratish"}
    </button>
  );
}
