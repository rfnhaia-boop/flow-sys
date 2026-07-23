import { motion } from 'framer-motion';

// Entrega 3, Bloco 2.15/2.16 — card de agendamento compartilhado (Recepção e Minha Agenda).
// Cuida só de responsividade/apresentação: em <640px vira 3 linhas (horário+nome / serviço·quem
// / status+ação) pra nome e serviço nunca truncarem; tablet e desktop mantêm a linha única. As
// duas variantes ficam montadas ao mesmo tempo (uma escondida via CSS) porque o conteúdo de cada
// seção varia demais (nem toda linha tem horário, status ou ação) pra resolver só com reflow.
// Não decide QUAIS status/ação aparecem — isso é 100% de quem chama (cada contexto/página tem
// suas próprias regras de papel).
export function AppointmentRow({ time, title, subtitle, status, action, onOpenDetail }: {
  time?: string;
  title: string;
  subtitle?: string;
  status?: React.ReactNode;
  action?: React.ReactNode;
  onOpenDetail?: () => void;
}) {
  return (
    <motion.div
      whileHover={onOpenDetail ? { y: -2 } : undefined}
      whileTap={onOpenDetail ? { scale: 0.99 } : undefined}
      className={`rounded-[26px] bg-zinc-950/60 border border-zinc-900 p-4.5 backdrop-blur-xl transition-all duration-300 shadow-lg relative overflow-hidden font-sans ${onOpenDetail ? 'cursor-pointer hover:border-zinc-800' : 'opacity-60'}`}
      onClick={onOpenDetail}
    >
      <div className="absolute top-0 left-[20%] right-[20%] h-[1px]" style={{
        background: 'linear-gradient(90deg, transparent, rgba(77, 158, 255, 0.15), transparent)',
      }} />

      {/* Mobile (<640px): empilhado, sem truncar */}
      <div className="sm:hidden">
        <div className="flex items-center gap-2.5">
          {time && <span className="text-xs font-black text-white flex-shrink-0 bg-zinc-900 border border-zinc-850 px-2 py-1 rounded-lg text-center">{time}</span>}
          <p className="flex-1 min-w-0 text-xs font-black text-white uppercase tracking-wider break-words">{title}</p>
        </div>
        {subtitle && <p className="text-[10px] text-zinc-500 mt-1.5 font-medium break-words">{subtitle}</p>}
        {(status || action) && (
          <div className="flex items-center justify-between gap-2.5 mt-3 flex-wrap">
            {status}
            {action}
          </div>
        )}
      </div>

      {/* Tablet/desktop (≥640px): linha única */}
      <div className="hidden sm:flex sm:items-center sm:gap-3.5">
        {time && <span className="text-xs font-black text-white w-14 flex-shrink-0 bg-zinc-900 border border-zinc-850 px-2 py-1 rounded-lg text-center">{time}</span>}
        <div className="flex-1 min-w-0">
          <p className="text-xs font-black text-white uppercase tracking-wider truncate">{title}</p>
          {subtitle && <p className="text-[10px] text-zinc-500 mt-0.5 truncate font-medium">{subtitle}</p>}
        </div>
        {status}
        {action}
      </div>
    </motion.div>
  );
}
