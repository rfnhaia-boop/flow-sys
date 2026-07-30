import { motion } from 'framer-motion';

// Entrega 3, Bloco 2.15/2.16 — card de agendamento compartilhado (Recepção e Minha Agenda).
export function AppointmentRow({ time, title, subtitle, status, action, onOpenDetail, dimmed }: {
  time?: string;
  title: string;
  subtitle?: string;
  status?: React.ReactNode;
  action?: React.ReactNode;
  onOpenDetail?: () => void;
  dimmed?: boolean;
}) {
  return (
    <motion.div
      whileHover={onOpenDetail ? { y: -2 } : undefined}
      whileTap={onOpenDetail ? { scale: 0.99 } : undefined}
      className={`rounded-[28px] bg-zinc-950/85 border border-zinc-900/80 p-5 backdrop-blur-xl transition-all duration-300 shadow-xl relative overflow-hidden font-sans ${onOpenDetail ? 'cursor-pointer hover:border-zinc-850 hover:bg-zinc-950/90' : ''} ${dimmed ? 'opacity-50' : 'opacity-100'}`}
      onClick={onOpenDetail}
      style={{
        boxShadow: dimmed ? 'none' : '0 10px 30px -5px rgba(0, 0, 0, 0.5), 0 0 20px rgba(77, 158, 255, 0.03)'
      }}
    >
      {/* Top Sheen Line */}
      <div className="absolute top-0 left-0 right-0 h-[1px]" style={{
        background: 'linear-gradient(90deg, transparent, rgba(77, 158, 255, 0.25), transparent)',
      }} />

      {/* Mobile (<640px): empilhado, sem truncar */}
      <div className="sm:hidden font-sans">
        <div className="flex items-center gap-2.5">
          {time && <span className="text-xs font-black text-white flex-shrink-0 bg-zinc-900 border border-zinc-850 px-2.5 py-1.5 rounded-xl text-center font-sans tracking-wide">{time}</span>}
          <p className="flex-1 min-w-0 text-xs font-black text-white uppercase tracking-wider break-words font-sans">{title}</p>
        </div>
        {subtitle && <p className="text-[10px] text-zinc-500 mt-2 font-medium break-words font-sans">{subtitle}</p>}
        {(status || action) && (
          <div className="flex items-center justify-between gap-3 mt-3 flex-wrap">
            {status}
            {action}
          </div>
        )}
      </div>

      {/* Tablet/desktop (≥640px): linha única */}
      <div className="hidden sm:flex sm:items-center sm:gap-4 font-sans">
        {time && <span className="text-xs font-black text-white w-14 flex-shrink-0 bg-zinc-900 border border-zinc-850 px-2 py-1.5 rounded-xl text-center font-sans tracking-wide">{time}</span>}
        <div className="flex-1 min-w-0 font-sans">
          <p className="text-xs font-black text-white uppercase tracking-wider truncate font-sans">{title}</p>
          {subtitle && <p className="text-[10px] text-zinc-550 mt-0.5 truncate font-medium font-sans">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-3 flex-shrink-0">
          {status}
          {action}
        </div>
      </div>
    </motion.div>
  );
}