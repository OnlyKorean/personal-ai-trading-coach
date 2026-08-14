import { getOrCreateDefaultUser } from "@/trading/userService";
import { getTopMistakesForUser } from "@/analytics/statsService";
import { db } from "@/db";
import { lessons } from "@/db/schema";
import { desc, eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export default async function MistakesPage() {
  const user = await getOrCreateDefaultUser();
  const mistakes = await getTopMistakesForUser(user.id, 50);
  const lessonRows = await db.select().from(lessons).where(eq(lessons.userId, user.id)).orderBy(desc(lessons.createdAt)).limit(50);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-xs uppercase tracking-widest text-slate-500">Mistakes &amp; Lessons</p>
        <h1 className="text-2xl font-semibold">Xatolar va darslar (real tradelardan)</h1>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-white/5 bg-[#121826] p-5">
          <h2 className="mb-3 text-sm font-medium text-slate-300">Takrorlanuvchi xatolar</h2>
          {mistakes.length === 0 ? (
            <p className="text-sm text-slate-500">Hozircha xato qayd etilmagan. Trade yoping va xatolarni belgilang.</p>
          ) : (
            <ul className="space-y-3">
              {mistakes.map((m) => (
                <li key={m.id} className="rounded-lg border border-white/5 bg-black/20 p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-slate-200">{m.name}</span>
                    <span className="rounded-full bg-red-500/10 px-2 py-0.5 text-xs text-red-400">{m.occurrences}x</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">Taxminiy zarar: ${m.totalCost} · Oxirgi marta: {new Date(m.lastSeenAt).toLocaleDateString()}</p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-white/5 bg-[#121826] p-5">
          <h2 className="mb-3 text-sm font-medium text-slate-300">Saqlangan darslar</h2>
          {lessonRows.length === 0 ? (
            <p className="text-sm text-slate-500">Hozircha dars saqlanmagan.</p>
          ) : (
            <ul className="space-y-3">
              {lessonRows.map((l) => (
                <li key={l.id} className="rounded-lg border border-white/5 bg-black/20 p-3 text-sm text-slate-300">
                  {l.content}
                  <p className="mt-1 text-xs text-slate-500">{new Date(l.createdAt).toLocaleDateString()} · {l.source}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
