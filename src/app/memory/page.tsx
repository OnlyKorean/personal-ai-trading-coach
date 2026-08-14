import { getOrCreateDefaultUser } from "@/trading/userService";
import { listMemories } from "@/memory/memoryService";
import { Badge } from "@/components/Badge";
import AddMemoryForm from "./AddMemoryForm";

export const dynamic = "force-dynamic";

export default async function MemoryPage() {
  const user = await getOrCreateDefaultUser();
  const memories = await listMemories(user.id);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-xs uppercase tracking-widest text-slate-500">Long-term Memory</p>
        <h1 className="text-2xl font-semibold">Xotira tizimi ({memories.length})</h1>
        <p className="mt-1 text-sm text-slate-500">
          Faqat muhim, takrorlanuvchi yoki statistik asosga ega ma&apos;lumotlar saqlanadi. Semantik qidiruv Telegram va AI chat orqali ishlatiladi.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-3">
          {memories.length === 0 && <p className="text-sm text-slate-500">Hozircha xotira yo&apos;q.</p>}
          {memories.map((m) => (
            <div key={m.id} className="rounded-xl border border-white/5 bg-[#121826] p-4">
              <div className="mb-2 flex items-center justify-between">
                <Badge tone="info">{m.type}</Badge>
                <span className="text-xs text-slate-500">importance {m.importance} · confidence {Number(m.confidence).toFixed(2)}</span>
              </div>
              <p className="text-sm text-slate-300">{m.content}</p>
              <p className="mt-2 text-xs text-slate-600">source: {m.source} · {new Date(m.createdAt).toLocaleString()}</p>
            </div>
          ))}
        </div>
        <AddMemoryForm />
      </div>
    </div>
  );
}
