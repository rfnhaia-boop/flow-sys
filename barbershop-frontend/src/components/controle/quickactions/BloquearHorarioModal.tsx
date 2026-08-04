'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { X, Ban } from 'lucide-react';
import { scheduleBlockApi } from '@/api/services';
import { getErrorMessage } from '@/api/client';
import toast from 'react-hot-toast';

// Ações Rápidas / Bloquear Horário — bloqueio geral (barbearia inteira) ou de um profissional
// específico num intervalo de data/hora, pra abrir sem sair da Central Operacional.
interface Props {
  professionals: { id: string; name: string }[];
  onClose: () => void;
  onBlocked: () => void;
}

export function BloquearHorarioModal({ professionals, onClose, onBlocked }: Props) {
  const [professionalId, setProfessionalId] = useState<string>('');
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [reason, setReason] = useState('');

  const createMutation = useMutation({
    mutationFn: () => {
      const startAt = new Date(`${date}T${startTime}`).toISOString();
      const endAt = new Date(`${date}T${endTime}`).toISOString();
      const dto = { startAt, endAt, reason: reason.trim() || undefined };
      return professionalId
        ? scheduleBlockApi.createProfessional(professionalId, dto)
        : scheduleBlockApi.createGeneral(dto);
    },
    onSuccess: () => {
      toast.success('Horário bloqueado.');
      onBlocked();
    },
    onError: (err: unknown) => toast.error(getErrorMessage(err, 'Erro ao bloquear horário.')),
  });

  const canSubmit = !!date && !!startTime && !!endTime && startTime < endTime;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.7)' }} onClick={onClose}>
      <div
        className="w-full max-w-md rounded-3xl p-6"
        style={{ background: '#141414', border: '1px solid rgba(255,255,255,0.08)' }}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <Ban size={16} className="text-red-400" />
            <h2 className="text-sm font-bold text-white">Bloquear horário</h2>
          </div>
          <button onClick={onClose} className="text-zinc-500 hover:text-white p-1">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">Quem fica bloqueado</label>
            <div className="flex flex-wrap gap-2">
              <button
                type="button" onClick={() => setProfessionalId('')}
                className="px-3 py-2 rounded-xl text-xs font-semibold transition-all"
                style={{
                  background: !professionalId ? 'rgba(239,68,68,0.15)' : 'rgba(255,255,255,0.04)',
                  border: `1px solid ${!professionalId ? 'rgba(239,68,68,0.4)' : 'rgba(255,255,255,0.08)'}`,
                  color: !professionalId ? '#f87171' : '#d4d4d8',
                }}
              >
                Barbearia inteira
              </button>
              {professionals.map(p => (
                <button
                  key={p.id} type="button" onClick={() => setProfessionalId(p.id)}
                  className="px-3 py-2 rounded-xl text-xs font-semibold transition-all"
                  style={{
                    background: professionalId === p.id ? 'rgba(239,68,68,0.15)' : 'rgba(255,255,255,0.04)',
                    border: `1px solid ${professionalId === p.id ? 'rgba(239,68,68,0.4)' : 'rgba(255,255,255,0.08)'}`,
                    color: professionalId === p.id ? '#f87171' : '#d4d4d8',
                  }}
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">Data</label>
            <input
              type="date" value={date} onChange={e => setDate(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-zinc-800 bg-zinc-900 text-white text-sm focus:outline-none focus:border-red-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">Início</label>
              <input
                type="time" value={startTime} onChange={e => setStartTime(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-zinc-800 bg-zinc-900 text-white text-sm focus:outline-none focus:border-red-500"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">Fim</label>
              <input
                type="time" value={endTime} onChange={e => setEndTime(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-zinc-800 bg-zinc-900 text-white text-sm focus:outline-none focus:border-red-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">Motivo (opcional)</label>
            <input
              value={reason} onChange={e => setReason(e.target.value)} placeholder="Ex: Almoço, manutenção..."
              className="w-full px-3 py-2.5 rounded-xl border border-zinc-800 bg-zinc-900 text-white text-sm focus:outline-none focus:border-red-500"
            />
          </div>

          <button
            type="button"
            disabled={!canSubmit || createMutation.isPending}
            onClick={() => createMutation.mutate()}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold uppercase tracking-wider transition-all disabled:opacity-40"
            style={{ background: '#ef4444', color: '#fff' }}
          >
            {createMutation.isPending ? 'Bloqueando...' : 'Bloquear'}
          </button>
        </div>
      </div>
    </div>
  );
}
