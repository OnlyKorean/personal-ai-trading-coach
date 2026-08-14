import { getOrCreateDefaultUser, getProfile } from "@/trading/userService";
import SettingsForm from "./SettingsForm";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await getOrCreateDefaultUser();
  const profile = await getProfile(user.id);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-xs uppercase tracking-widest text-slate-500">Settings</p>
        <h1 className="text-2xl font-semibold">Trading profili va risk sozlamalari</h1>
      </div>
      {profile && <SettingsForm profile={profile} />}

      <div className="rounded-xl border border-white/5 bg-[#121826] p-5 text-sm text-slate-400">
        <h3 className="mb-2 font-medium text-slate-300">Telegram bot ulash</h3>
        <p>
          1. <code className="rounded bg-black/30 px-1">.env</code> faylida <code className="rounded bg-black/30 px-1">TELEGRAM_BOT_TOKEN</code> ni sozlang.
        </p>
        <p>
          2. Deploy qilingandan so&apos;ng: <code className="rounded bg-black/30 px-1">GET /api/telegram/setup?url=https://domeningiz.com/api/telegram/webhook</code> ni oching.
        </p>
        <p>3. Botga /start yozing.</p>
      </div>
    </div>
  );
}
