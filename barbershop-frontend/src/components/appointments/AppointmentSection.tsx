// Entrega 3, Bloco 2.15/2.16 — cabeçalho de seção compartilhado (Recepção e Minha Agenda).
export function AppointmentSection({ title, count, color, children }: {
  title: string;
  count: number;
  color: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-3.5 font-sans">
      <div className="flex items-center gap-2.5">
        <span className="w-2.5 h-2.5 rounded-full" style={{ background: color, boxShadow: `0 0 10px ${color}` }} />
        <h2 className="text-xs font-black uppercase tracking-widest text-white font-sans">{title}</h2>
        <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-zinc-900 border border-zinc-850 text-zinc-550">{count}</span>
      </div>
      {children}
    </div>
  );
}
