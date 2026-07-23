import { motion } from 'framer-motion';

// Entrega 3, Bloco 2.15/2.16 — botão de ação compartilhado (Recepção e Minha Agenda). Puramente
// apresentacional: recebe ícone/rótulo/onClick prontos, não decide QUANDO deve aparecer — isso é
// responsabilidade de cada página (contexto Reception vs Professional têm regras diferentes).
export function AppointmentActionButton({ icon, label, onClick, loading, primary }: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  loading?: boolean;
  primary?: boolean;
}) {
  return (
    <motion.button
      whileHover={{ scale: 1.03 }}
      whileTap={{ scale: 0.97 }}
      type="button"
      disabled={loading}
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest px-4 py-3.5 sm:py-2.5 rounded-xl transition-all disabled:opacity-40 flex-shrink-0 cursor-pointer border-none font-sans"
      style={primary
        ? { background: 'linear-gradient(135deg, var(--gold), var(--gold-deep))', color: '#000', boxShadow: '0 4px 15px rgba(77, 158, 255, 0.2)' }
        : { background: 'rgba(77,158,255,0.08)', color: '#4D9EFF', border: '1px solid rgba(77,158,255,0.2)' }}
    >
      {icon}
      <span>{label}</span>
    </motion.button>
  );
}
