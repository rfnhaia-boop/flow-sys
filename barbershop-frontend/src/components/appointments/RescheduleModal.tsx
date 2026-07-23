import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { X, Loader2, CalendarClock } from 'lucide-react';
import { appointmentsApi } from '../../api/services';
import { getErrorMessage } from '../../api/client';
import type { Appointment } from '../../types';
import toast from 'react-hot-toast';

// Entrega 3, Bloco 2.13/2.15 — reagendamento interno (dono ou recepção). Não existia UI pro
// lado barbearia antes desta entrega — só o reagendamento do cliente (MyAppointmentsPanel).
interface Props {
  appointment: Appointment;
  onClose: () => void;
  onRescheduled: (appointment: Appointment) => void;
}

// new Date(local) + toISOString == mesma convenção já usada no resto do app pro horário de
// agendamento (assume navegador no fuso do Brasil).
function toApiDateTime(date: string, time: string): string {
  return new Date(`${date}T${time}`).toISOString();
}

// Data/hora LOCAIS (não UTC) — usar toISOString().slice(0,10) pra data quebraria perto da
// virada de meia-noite (UTC-3 x UTC caem em dias diferentes).
function toLocalDateInput(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function RescheduleModal({ appointment, onClose, onRescheduled }: Props) {
  const current = new Date(appointment.scheduledAt);
  const [date, setDate] = useState(toLocalDateInput(current));
  const [time, setTime] = useState(current.toTimeString().slice(0, 5));

  const mutation = useMutation({
    mutationFn: () => appointmentsApi.reschedule(appointment.id, toApiDateTime(date, time)),
    onSuccess: (appt) => {
      toast.success('Agendamento reagendado.');
      onRescheduled(appt);
    },
    onError: (err: any) => toast.error(getErrorMessage(err, 'Erro ao reagendar — horário pode estar ocupado.')),
  });

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.7)' }} onClick={onClose}>
      <div
        className="w-full max-w-sm rounded-3xl p-6"
        style={{ background: '#141414', border: '1px solid rgba(255,255,255,0.08)' }}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <CalendarClock size={16} className="text-amber-400" />
            <h2 className="text-sm font-bold text-white">Reagendar</h2>
          </div>
          <button onClick={onClose} className="text-zinc-500 hover:text-white p-1">
            <X size={18} />
          </button>
        </div>

        <p className="text-xs mb-4" style={{ color: 'var(--text-faint)' }}>{appointment.clientName} — {appointment.serviceName}</p>

        <div className="flex gap-3 mb-5">
          <div className="flex-1">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">Data</label>
            <input
              type="date" value={date} onChange={e => setDate(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-zinc-800 bg-zinc-900 text-white text-sm focus:outline-none focus:border-amber-500"
            />
          </div>
          <div className="flex-1">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">Hora</label>
            <input
              type="time" value={time} onChange={e => setTime(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-zinc-800 bg-zinc-900 text-white text-sm focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>

        {mutation.isError && (
          <p className="text-xs mb-3 px-3 py-2 rounded-lg" style={{ background: 'rgba(239,68,68,0.1)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.2)' }}>
            {getErrorMessage(mutation.error, 'Horário indisponível — escolha outro.')}
          </p>
        )}

        <button
          type="button"
          disabled={!date || !time || mutation.isPending}
          onClick={() => mutation.mutate()}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold uppercase tracking-wider transition-all disabled:opacity-40"
          style={{ background: '#f0b93f', color: '#000' }}
        >
          {mutation.isPending ? <Loader2 size={16} className="animate-spin" /> : 'Confirmar novo horário'}
        </button>
      </div>
    </div>
  );
}
