import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { loyaltyApi } from '../../api/services';
import type { LoyaltySubscription } from '../../api/services';

const WEEKDAYS = [
  { value: 0, label: 'Dom' },
  { value: 1, label: 'Seg' },
  { value: 2, label: 'Ter' },
  { value: 3, label: 'Qua' },
  { value: 4, label: 'Qui' },
  { value: 5, label: 'Sex' },
  { value: 6, label: 'Sáb' },
];

// Gera as próximas ocorrências dos dias da semana escolhidos, de amanhã até o fim do período
// atual da assinatura, cortando no limite de cortes restantes do plano (null = ilimitado).
function computeOccurrences(weekdays: number[], time: string, periodEnd: string, maxCount: number | null): Date[] {
  const [hh, mm] = time.split(':').map(Number);
  const end = new Date(periodEnd);
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);
  cursor.setDate(cursor.getDate() + 1);

  const dates: Date[] = [];
  while (cursor <= end && (maxCount == null || dates.length < maxCount)) {
    if (weekdays.includes(cursor.getDay())) {
      const d = new Date(cursor);
      d.setHours(hh, mm, 0, 0);
      dates.push(d);
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
}

interface Props {
  subscription: LoyaltySubscription;
  accent: string;
  accentRgb: string;
}

export function RecurringBookingPanel({ subscription, accent, accentRgb }: Props) {
  const qc = useQueryClient();
  const [selectedWeekdays, setSelectedWeekdays] = useState<number[]>([]);
  const [time, setTime] = useState('10:00');
  const [serviceId, setServiceId] = useState(subscription.eligibleServiceIds[0] || '');
  const [lastResult, setLastResult] = useState<{ created: number; failed: number } | null>(null);

  const toggleWeekday = (day: number) => {
    setSelectedWeekdays(prev => prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day]);
  };

  const mutation = useMutation({
    mutationFn: () => {
      const occurrences = computeOccurrences(selectedWeekdays, time, subscription.currentPeriodEnd, subscription.cutsRemainingThisPeriod);
      if (occurrences.length === 0) throw new Error('Nenhuma data disponível pra gerar com essa escolha.');
      return loyaltyApi.createRecurringBookings(subscription.id, {
        serviceId,
        scheduledAts: occurrences.map(d => d.toISOString()),
      });
    },
    onSuccess: (results) => {
      const created = results.filter(r => r.success).length;
      const failed = results.filter(r => !r.success).length;
      setLastResult({ created, failed });
      qc.invalidateQueries({ queryKey: ['my-appointments'] });
      qc.invalidateQueries({ queryKey: ['loyalty-my-subscriptions'] });
      if (created > 0) toast.success(`${created} agendamento${created > 1 ? 's' : ''} confirmado${created > 1 ? 's' : ''}!`);
      if (failed > 0) toast.error(`${failed} data${failed > 1 ? 's' : ''} não pôde${failed > 1 ? 'ram' : ''} ser agendada${failed > 1 ? 's' : ''} (conflito de horário).`);
    },
    onError: (err: unknown) => toast.error(err instanceof Error ? err.message : 'Erro ao agendar.'),
  });

  return (
    <div className="mt-4 pt-4 border-t border-white/[0.06]">
      <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-2">Agendar dias fixos no mês</p>

      {subscription.eligibleServiceIds.length > 1 && (
        <select
          value={serviceId}
          onChange={e => setServiceId(e.target.value)}
          className="w-full mb-2 bg-zinc-950/80 border border-zinc-800 rounded-lg px-2 py-1.5 text-[11px] text-white"
        >
          {subscription.eligibleServiceIds.map((id, i) => (
            <option key={id} value={id}>{subscription.eligibleServiceNames[i]}</option>
          ))}
        </select>
      )}

      <div className="flex gap-1.5 justify-center mb-3">
        {WEEKDAYS.map(w => (
          <button
            key={w.value}
            type="button"
            onClick={() => toggleWeekday(w.value)}
            className="w-9 h-9 rounded-lg text-[10px] font-black transition-all"
            style={selectedWeekdays.includes(w.value)
              ? { background: `rgba(${accentRgb}, 0.2)`, color: accent, border: `1px solid ${accent}` }
              : { background: 'rgba(255,255,255,0.04)', color: '#71717a', border: '1px solid rgba(255,255,255,0.08)' }}
          >
            {w.label}
          </button>
        ))}
      </div>

      <div className="flex gap-2 mb-3">
        <input
          type="time" value={time} onChange={e => setTime(e.target.value)}
          className="flex-1 bg-zinc-950/80 border border-zinc-800 rounded-lg px-2 py-2 text-xs text-white"
        />
        <button
          type="button"
          disabled={selectedWeekdays.length === 0 || !serviceId || mutation.isPending}
          onClick={() => mutation.mutate()}
          className="px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-wider disabled:opacity-40"
          style={{ background: `linear-gradient(135deg, ${accent}, rgba(${accentRgb}, 0.8))`, color: '#080808' }}
        >
          {mutation.isPending ? 'Agendando...' : 'Confirmar'}
        </button>
      </div>

      <p className="text-[9px] text-zinc-500">Marca automaticamente nesses dias até o fim do período atual, respeitando o limite do plano.</p>

      {lastResult && (
        <div className="mt-2 flex items-center gap-2 text-[10px]">
          {lastResult.created > 0 && <span className="flex items-center gap-1 text-emerald-400"><CheckCircle size={11} /> {lastResult.created} confirmados</span>}
          {lastResult.failed > 0 && <span className="flex items-center gap-1 text-red-400"><AlertCircle size={11} /> {lastResult.failed} com conflito</span>}
        </div>
      )}
    </div>
  );
}
