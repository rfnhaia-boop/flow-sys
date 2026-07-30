'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Lock, PlayCircle, Square, Loader2 } from 'lucide-react';
import { useOperationalJourney } from '@/hooks/useOperationalJourney';
import { useAuth } from '@/contexts/AuthContext';
import { professionalsApi } from '@/api/services';
import { EndOperationModal } from './EndOperationModal';

// Banner funcional pras telas do dia a dia (Dashboard, Agenda, Minha Área do profissional).
// Mesma jornada operacional da Central (/recepcao/central) — abrir/fechar aqui reflete lá e
// vice-versa, porque os dois lugares leem/escrevem o mesmo useOperationalJourney/backend.
// A trava de verdade (não deixar iniciar atendimento sem operação aberta) já está no backend
// (AppointmentService.StartAsync/ProfessionalStartAsync); este banner só dá visibilidade + ação.
export function OperationStatusBanner() {
  const { status, summary, isLoading, isOpening, isClosing, error, openJourney, closeJourney } = useOperationalJourney();
  const { user } = useAuth();

  // Profissional só pode abrir/fechar a jornada se a barbearia tiver ligado essa
  // permissão explicitamente (BarberProfile.AllowProfessionalsToOpenOperation).
  const { data: professionalMe } = useQuery({
    queryKey: ['professional-me-can-open-operation'],
    queryFn: () => professionalsApi.getMe(),
    enabled: user?.userType === 'Professional',
    staleTime: 60000,
  });

  const canManage =
    user?.userType === 'Barber' ||
    user?.userType === 'Receptionist' ||
    (user?.userType === 'Professional' && !!professionalMe?.canOpenOperation);

  const [openFormVisible, setOpenFormVisible] = useState(false);
  const [openingCash, setOpeningCash] = useState('0');
  const [showEndModal, setShowEndModal] = useState(false);

  if (isLoading) return null;

  if (status === 'ACTIVE') {
    if (!canManage) {
      return (
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold mb-4"
          style={{ background: 'rgba(34,197,94,0.08)', borderColor: 'rgba(34,197,94,0.25)', color: '#4ade80' }}>
          <span className="w-2 h-2 rounded-full bg-green-400" /> Operação aberta
        </div>
      );
    }
    return (
      <>
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold mb-4"
          style={{ background: 'rgba(34,197,94,0.08)', borderColor: 'rgba(34,197,94,0.25)', color: '#4ade80' }}>
          <span className="w-2 h-2 rounded-full bg-green-400" /> Operação aberta
          <button onClick={() => setShowEndModal(true)} className="ml-auto flex items-center gap-1.5 underline hover:opacity-80">
            <Square size={11} className="fill-current" /> Fechar operação
          </button>
        </div>
        <EndOperationModal
          isOpen={showEndModal}
          onClose={() => setShowEndModal(false)}
          summary={summary}
          isSubmitting={isClosing}
          errorMessage={error?.message}
          onConfirmEnd={async ({ countedCashAmount, closingJustification }) => {
            try {
              await closeJourney({ countedCashAmount, closingJustification });
              setShowEndModal(false);
            } catch {
              // O hook mantém o erro estruturado pro modal mostrar.
            }
          }}
        />
      </>
    );
  }

  // Fechada/encerrada
  if (!canManage) {
    return (
      <div className="flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold mb-4"
        style={{ background: 'rgba(239,68,68,0.08)', borderColor: 'rgba(239,68,68,0.25)', color: '#f87171' }}>
        <Lock size={13} />
        Operação do dia ainda não foi aberta — aguarde o responsável abrir pra começar a atender.
      </div>
    );
  }

  return (
    <div className="mb-4">
      <div className="flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold"
        style={{ background: 'rgba(239,68,68,0.08)', borderColor: 'rgba(239,68,68,0.25)', color: '#f87171' }}>
        <Lock size={13} />
        Operação do dia ainda não foi aberta — atendimentos não podem começar.
        <button onClick={() => setOpenFormVisible(v => !v)} className="ml-auto flex items-center gap-1.5 underline hover:opacity-80">
          <PlayCircle size={13} /> Abrir operação
        </button>
      </div>

      {openFormVisible && (
        <div className="flex items-center gap-3 mt-2 p-3 rounded-xl border border-white/[0.06] bg-white/[0.02]">
          <label className="text-[10px] text-zinc-500 uppercase tracking-widest font-black">Caixa inicial (R$)</label>
          <input
            type="number"
            value={openingCash}
            onChange={e => setOpeningCash(e.target.value)}
            className="w-28 bg-white/[0.02] border border-white/[0.06] rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-white/[0.12]"
          />
          <button
            disabled={isOpening}
            onClick={async () => {
              try {
                await openJourney({ openingCashAmount: Number(openingCash) || 0 });
                setOpenFormVisible(false);
              } catch {
                // O hook mantém o erro estruturado.
              }
            }}
            className="px-4 py-1.5 rounded-lg text-xs font-bold text-white disabled:opacity-50"
            style={{ background: '#4D9EFF' }}
          >
            {isOpening ? <Loader2 size={13} className="animate-spin" /> : 'Confirmar abertura'}
          </button>
          {error && <p className="text-xs text-red-400">{error.message}</p>}
        </div>
      )}
    </div>
  );
}
