'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X, Coffee, User } from 'lucide-react';
import { professionalsApi } from '@/api/services';
import { getErrorMessage } from '@/api/client';
import toast from 'react-hot-toast';

// Ações Rápidas / Pausa Profissional — dono escolhe um profissional e alterna
// Disponível <-> Pausa sem precisar ir pra lista de Equipe.
interface Props {
  professionals: { id: string; name: string; photoUrl?: string; operationalStatus: 'Offline' | 'Available' | 'Paused' }[];
  onClose: () => void;
  onChanged: () => void;
}

const STATUS_LABEL: Record<string, string> = { Offline: 'Offline', Available: 'Disponível', Paused: 'Em pausa' };

export function PausaProfissionalModal({ professionals, onClose, onChanged }: Props) {
  const qc = useQueryClient();

  const toggleMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'Available' | 'Paused' }) =>
      professionalsApi.setOperationalStatus(id, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['staff-context'] });
      onChanged();
    },
    onError: (err: unknown) => toast.error(getErrorMessage(err, 'Erro ao atualizar status.')),
  });

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.7)' }} onClick={onClose}>
      <div
        className="w-full max-w-md rounded-3xl p-6 max-h-[80vh] overflow-y-auto"
        style={{ background: '#141414', border: '1px solid rgba(255,255,255,0.08)' }}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <Coffee size={16} className="text-yellow-400" />
            <h2 className="text-sm font-bold text-white">Pausa profissional</h2>
          </div>
          <button onClick={onClose} className="text-zinc-500 hover:text-white p-1">
            <X size={18} />
          </button>
        </div>

        {professionals.length === 0 ? (
          <p className="text-xs text-center py-8" style={{ color: 'var(--text-faint)' }}>Nenhum profissional cadastrado.</p>
        ) : (
          <div className="space-y-2">
            {professionals.map(p => {
              const isPaused = p.operationalStatus === 'Paused';
              return (
                <div
                  key={p.id}
                  className="flex items-center gap-3 p-3 rounded-xl"
                  style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}
                >
                  <div className="w-9 h-9 rounded-lg overflow-hidden flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(234,179,8,0.15)' }}>
                    {p.photoUrl ? <img src={p.photoUrl} alt="" className="w-full h-full object-cover" /> : <User size={16} className="text-yellow-400" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-white truncate">{p.name}</p>
                    <p className="text-[10px]" style={{ color: isPaused ? '#f0b93f' : '#71717a' }}>{STATUS_LABEL[p.operationalStatus]}</p>
                  </div>
                  <button
                    type="button"
                    disabled={toggleMutation.isPending}
                    onClick={() => toggleMutation.mutate({ id: p.id, status: isPaused ? 'Available' : 'Paused' })}
                    className="text-[10px] font-black uppercase tracking-wider px-3 py-2 rounded-lg transition-all disabled:opacity-40 flex-shrink-0"
                    style={isPaused
                      ? { background: 'rgba(34,197,94,0.15)', color: '#4ade80', border: '1px solid rgba(34,197,94,0.3)' }
                      : { background: 'rgba(234,179,8,0.15)', color: '#f0b93f', border: '1px solid rgba(234,179,8,0.3)' }}
                  >
                    {isPaused ? 'Reativar' : 'Pausar'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
