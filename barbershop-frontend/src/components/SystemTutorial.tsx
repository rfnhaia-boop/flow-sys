import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X, ChevronRight, ChevronLeft, Check,
  LayoutDashboard, Calendar, ClipboardList, Users, Globe, Tag, Wallet, Settings,
} from 'lucide-react';

interface TutorialStep {
  icon: React.ElementType;
  title: string;
  text: string;
}

const TUTORIAL_STEPS: TutorialStep[] = [
  {
    icon: LayoutDashboard,
    title: 'Dashboard',
    text: 'Aqui você vê um resumo do seu dia: agendamentos, receita, avaliações e ações rápidas como registrar um atendimento avulso.',
  },
  {
    icon: Calendar,
    title: 'Agenda',
    text: 'Veja e gerencie seus horários, confirme ou cancele agendamentos e acompanhe os atendimentos marcados dia a dia.',
  },
  {
    icon: ClipboardList,
    title: 'Recepção',
    text: 'Controle a fila de espera e o atendimento do dia, útil para quem tem alguém cuidando da recepção do salão.',
  },
  {
    icon: Users,
    title: 'Equipe',
    text: 'Em Clientes e Profissionais você acompanha sua base de clientes e cadastra os profissionais que trabalham com você.',
  },
  {
    icon: Globe,
    title: 'Minha Página',
    text: 'É a sua página pública, onde os clientes encontram seus serviços e fazem agendamentos online.',
  },
  {
    icon: Tag,
    title: 'Ofertas',
    text: 'Crie descontos e promoções para atrair mais clientes e vender mais nos horários mais vazios.',
  },
  {
    icon: Wallet,
    title: 'Financeiro e Relatórios',
    text: 'Acompanhe seu faturamento, comissões e o desempenho do seu negócio ao longo do tempo.',
  },
  {
    icon: Settings,
    title: 'Configurações',
    text: 'Ajuste sua chave Pix, endereço, banner e demais dados do seu perfil sempre que precisar.',
  },
];

interface Props {
  onClose: () => void;
}

export function SystemTutorial({ onClose }: Props) {
  const [step, setStep] = useState(0);
  const isLast = step === TUTORIAL_STEPS.length - 1;
  const current = TUTORIAL_STEPS[step];
  const Icon = current.icon;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 glass-modal-backdrop z-[200] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.95, opacity: 0, y: 20 }}
        className="glass-panel !rounded-3xl w-full max-w-lg overflow-hidden flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 pb-0">
          <div className="flex items-center justify-between mb-3">
            <img src="/logo-preta-png.png" alt="Flow" className="h-10 select-none" style={{ filter: 'brightness(0.8)' }} />
            <button onClick={onClose} className="p-2 rounded-xl transition-all hover:bg-white/5" style={{ color: 'var(--text-faint)' }}>
              <X size={18} />
            </button>
          </div>
          <div className="flex items-center gap-3">
            <Icon size={18} style={{ color: 'var(--gold)' }} />
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em]" style={{ color: 'var(--text-faint)' }}>
                {step + 1} de {TUTORIAL_STEPS.length}
              </p>
              <h2 className="text-base font-semibold" style={{ color: 'var(--text)', fontFamily: 'var(--font-display)' }}>
                {current.title}
              </h2>
            </div>
          </div>
        </div>

        {/* Progress bar */}
        <div className="mx-5 mt-3 h-1 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.06)' }}>
          <motion.div
            className="h-full rounded-full"
            style={{ background: 'var(--gold)' }}
            animate={{ width: `${((step + 1) / TUTORIAL_STEPS.length) * 100}%` }}
            transition={{ duration: 0.3 }}
          />
        </div>

        {/* Content */}
        <div className="p-5">
          <AnimatePresence mode="wait">
            <motion.p
              key={step}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
              className="text-sm leading-relaxed"
              style={{ color: 'var(--text-muted)' }}
            >
              {current.text}
            </motion.p>
          </AnimatePresence>
        </div>

        {/* Footer */}
        <div className="p-5 pt-0 flex items-center gap-3">
          {step === 0 ? (
            <button
              onClick={onClose}
              className="text-xs font-medium transition-colors hover:underline"
              style={{ color: 'var(--text-faint)' }}
            >
              Pular
            </button>
          ) : (
            <button
              onClick={() => setStep(s => s - 1)}
              className="flex items-center gap-1.5 px-4 py-3 rounded-xl text-sm font-medium transition-all hover:bg-white/5"
              style={{ color: 'var(--text-muted)', border: '1px solid rgba(255,255,255,0.06)' }}
            >
              <ChevronLeft size={16} /> Anterior
            </button>
          )}
          <button
            onClick={isLast ? onClose : () => setStep(s => s + 1)}
            className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold uppercase tracking-wider transition-all"
            style={{ background: 'var(--gold)', color: '#0a0a0a' }}
          >
            {isLast ? (
              <><Check size={16} /> Concluir</>
            ) : (
              <>Próximo <ChevronRight size={16} /></>
            )}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
