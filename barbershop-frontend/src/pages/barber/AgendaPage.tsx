import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { appointmentsApi } from '../../api/services';
import { format, addDays, startOfWeek, addWeeks, subWeeks, isSameDay } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, CheckCircle, XCircle, Calendar } from 'lucide-react';
import toast from 'react-hot-toast';
import type { Appointment } from '../../types';

const STATUS_COLOR: Record<string, string> = {
  Pending:   'border-l-amber-400  bg-amber-50   dark:bg-amber-900/20',
  Confirmed: 'border-l-green-400  bg-green-50   dark:bg-green-900/20',
  Completed: 'border-l-blue-400   bg-blue-50    dark:bg-blue-900/20',
  Cancelled: 'border-l-red-300    bg-red-50     dark:bg-red-900/10  opacity-60',
  InProgress:'border-l-purple-400 bg-purple-50  dark:bg-purple-900/20',
};
const STATUS_LABEL: Record<string, string> = {
  Pending: 'Aguardando', Confirmed: 'Confirmado', Completed: 'Concluído',
  Cancelled: 'Cancelado', InProgress: 'Em andamento', NoShow: 'Faltou',
};

export function AgendaPage() {
  const qc = useQueryClient();
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [selectedDay, setSelectedDay] = useState(new Date());

  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const { data: appts = [], isLoading } = useQuery<Appointment[]>({
    queryKey: ['barber-appts-agenda', format(selectedDay, 'yyyy-MM-dd')],
    queryFn: () => appointmentsApi.getBarber(format(selectedDay, 'yyyy-MM-dd')),
    refetchInterval: 20000,
  });

  const confirmMutation = useMutation({
    mutationFn: (id: string) => appointmentsApi.confirm(id),
    onSuccess: () => {
      toast.success('Confirmado! Cliente será notificado.');
      qc.invalidateQueries({ queryKey: ['barber-appts-agenda'] });
      qc.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: () => toast.error('Erro ao confirmar.'),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => appointmentsApi.cancel(id, 'Cancelado pelo barbeiro'),
    onSuccess: () => {
      toast.success('Cancelado. Cliente será notificado.');
      qc.invalidateQueries({ queryKey: ['barber-appts-agenda'] });
      qc.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: () => toast.error('Erro ao cancelar.'),
  });

  return (
    <div className="min-h-screen">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">

        <h1 className="text-3xl font-extrabold text-gray-900 dark:text-white mb-6">Agenda</h1>

        {/* Navegação da semana */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-4 mb-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <button onClick={() => setWeekStart(w => subWeeks(w, 1))}
              className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
              <ChevronLeft size={18} className="text-gray-600 dark:text-gray-300" />
            </button>
            <span className="text-sm font-semibold text-gray-700 dark:text-gray-200">
              {format(weekStart, "d 'de' MMM", { locale: ptBR })} — {format(addDays(weekStart, 6), "d 'de' MMM", { locale: ptBR })}
            </span>
            <button onClick={() => setWeekStart(w => addWeeks(w, 1))}
              className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
              <ChevronRight size={18} className="text-gray-600 dark:text-gray-300" />
            </button>
          </div>

          {/* Dias da semana */}
          <div className="grid grid-cols-7 gap-1">
            {weekDays.map(day => {
              const isSelected = isSameDay(day, selectedDay);
              const isToday = isSameDay(day, new Date());
              return (
                <button key={day.toISOString()} onClick={() => setSelectedDay(day)}
                  className={`flex flex-col items-center py-2 px-1 rounded-xl transition-all ${isSelected ? 'bg-amber-500 text-white' : isToday ? 'bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400' : 'hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400'}`}>
                  <span className="text-xs font-medium capitalize">
                    {format(day, 'EEE', { locale: ptBR }).replace('.', '')}
                  </span>
                  <span className={`text-lg font-bold mt-0.5 ${isSelected ? 'text-white' : ''}`}>
                    {format(day, 'd')}
                  </span>
                  {isToday && !isSelected && (
                    <div className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-0.5" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Agendamentos do dia */}
        <div className="bg-white dark:bg-gray-800 rounded-3xl border border-gray-100 dark:border-gray-700 shadow-sm p-6">
          <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-4">
            {format(selectedDay, "EEEE, d 'de' MMMM", { locale: ptBR })}
          </h2>

          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map(i => <div key={i} className="h-20 bg-gray-100 dark:bg-gray-700 rounded-xl animate-pulse" />)}
            </div>
          ) : appts.length === 0 ? (
            <div className="text-center py-14 text-gray-400">
              <Calendar className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p className="font-medium">Nenhum agendamento nesse dia</p>
              <p className="text-sm mt-1">Os clientes podem agendar no seu perfil público</p>
            </div>
          ) : (
            <div className="space-y-3">
              {appts.map((appt) => (
                <div key={appt.id}
                  className={`flex items-center gap-4 p-4 rounded-2xl border-l-4 flex-wrap sm:flex-nowrap ${STATUS_COLOR[appt.status] ?? 'border-l-gray-300 bg-gray-50'}`}>

                  {/* Horário */}
                  <div className="text-center w-16 flex-shrink-0">
                    <p className="text-xl font-extrabold text-gray-900 dark:text-white">
                      {format(new Date(appt.scheduledAt), 'HH:mm')}
                    </p>
                    <p className="text-xs text-gray-400">{appt.serviceDuration}min</p>
                    <p className="text-xs text-gray-400">
                      até {format(new Date(appt.endsAt), 'HH:mm')}
                    </p>
                  </div>

                  {/* Dados */}
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-gray-900 dark:text-white truncate">
                      {appt.clientName || 'Cliente'}
                    </p>
                    {appt.clientPhone && (
                      <p className="text-xs text-gray-400">{appt.clientPhone}</p>
                    )}
                    <p className="text-sm text-gray-600 dark:text-gray-400 mt-0.5">{appt.serviceName}</p>
                    <p className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                      R$ {appt.servicePrice.toFixed(2)}
                    </p>
                    {appt.notes && (
                      <p className="text-xs text-gray-400 italic mt-1">"{appt.notes}"</p>
                    )}
                  </div>

                  {/* Status + ações */}
                  <div className="flex flex-col items-end gap-2 flex-shrink-0">
                    <span className="text-xs font-medium text-gray-600 dark:text-gray-400">
                      {STATUS_LABEL[appt.status] ?? appt.status}
                    </span>

                    {appt.status === 'Pending' && (
                      <div className="flex gap-2">
                        <button
                          onClick={() => confirmMutation.mutate(appt.id)}
                          disabled={confirmMutation.isPending}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-green-500 hover:bg-green-600 text-white text-xs font-medium transition-colors disabled:opacity-50"
                        >
                          <CheckCircle size={13} /> Confirmar
                        </button>
                        <button
                          onClick={() => cancelMutation.mutate(appt.id)}
                          disabled={cancelMutation.isPending}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-red-100 hover:bg-red-200 dark:bg-red-900/30 text-red-600 dark:text-red-400 text-xs font-medium transition-colors disabled:opacity-50"
                        >
                          <XCircle size={13} /> Recusar
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
