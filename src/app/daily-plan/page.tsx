import { getOrCreateDefaultUser } from "@/trading/userService";
import { listDailyPlans } from "@/trading/planningService";
import DailyPlanForm from "./DailyPlanForm";

export const dynamic = "force-dynamic";

export default async function DailyPlanPage() {
  const user = await getOrCreateDefaultUser();
  const plans = await listDailyPlans(user.id, 10);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-xs uppercase tracking-widest text-slate-500">Pre-session Planning</p>
        <h1 className="text-2xl font-semibold">Kunlik trading rejasi</h1>
        <p className="mt-1 text-sm text-slate-500">Bashoratlar hech qachon 100% aniqlik sifatida berilmaydi — faqat ehtimoliy stsenariylar.</p>
      </div>

      <DailyPlanForm />

      <div>
        <h2 className="mb-3 text-sm font-medium text-slate-300">Oldingi rejalar</h2>
        <div className="space-y-3">
          {plans.map((p) => (
            <div key={p.id} className="rounded-xl border border-white/5 bg-[#121826] p-4 text-sm">
              <p className="mb-1 text-xs text-slate-500">
                {p.planDate} · {p.session} · {(p.symbols ?? []).join(", ")}
              </p>
              <p className="text-slate-300">{p.primaryScenario}</p>
            </div>
          ))}
          {plans.length === 0 && <p className="text-sm text-slate-500">Hali reja tuzilmagan.</p>}
        </div>
      </div>
    </div>
  );
}
