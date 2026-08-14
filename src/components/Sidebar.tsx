"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: "📊" },
  { href: "/journal", label: "Journal", icon: "📓" },
  { href: "/analytics", label: "Analytics", icon: "📈" },
  { href: "/mistakes", label: "Mistakes", icon: "⚠️" },
  { href: "/setups", label: "Setups", icon: "🧩" },
  { href: "/memory", label: "Memory", icon: "🧠" },
  { href: "/daily-plan", label: "Daily Plan", icon: "🗓" },
  { href: "/reports", label: "Reports", icon: "📄" },
  { href: "/settings", label: "Settings", icon: "⚙️" },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-white/5 bg-[#0e1420] px-4 py-6 md:flex">
      <div className="mb-8 px-2">
        <p className="text-xs uppercase tracking-widest text-slate-500">Trading AI Assistant</p>
        <h1 className="mt-1 text-lg font-semibold text-slate-100">Only_Korean's Coach</h1>
      </div>
      <nav className="flex flex-1 flex-col gap-1">
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href || pathname?.startsWith(item.href + "/");
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                active ? "bg-emerald-500/10 text-emerald-400" : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
              }`}
            >
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="rounded-lg border border-white/5 bg-white/[0.02] p-3 text-xs text-slate-500">
        ICT/SMC coaching, journaling &amp; risk management. No autonomous trading — decisions stay with you.
      </div>
    </aside>
  );
}
