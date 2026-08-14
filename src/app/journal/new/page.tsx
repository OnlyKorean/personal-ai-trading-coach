import NewTradeForm from "./NewTradeForm";

export default function NewTradePage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-xs uppercase tracking-widest text-slate-500">Journal</p>
        <h1 className="text-2xl font-semibold">Yangi trade rejalashtirish</h1>
      </div>
      <NewTradeForm />
    </div>
  );
}
