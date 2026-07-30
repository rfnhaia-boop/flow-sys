import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { format, addDays, startOfWeek, addWeeks, subWeeks, isSameDay } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, Calendar, Clock, User, Scissors, TrendingUp, CheckCircle2, PhoneCall, PlayCircle, ArrowRight, UserX } from 'lucide-react';
import { appointmentsApi } from '../../api/services';
import { getErrorMessage } from '../../api/client';
import { AppointmentStatusBadge } from '../../components/appointments/AppointmentStatusBadge';
import { AppointmentActionButton } from '../../components/appointments/AppointmentActionButton';
import { getDelayDuration, getWaitingDuration } from '../../utils/appointmentTime';
import type { Appointment } from '../../types';
import toast from 'react-hot-toast';

// Entrega 3/4 — Agenda do profissional. Mesma visualização (semana em chips + abas de
// status) já validada na AgendaPage do dono, mas só com os atendimentos do profissional
// logado (via /appointments/professional/me) — sem dados de outros profissionais nem da
// operação como um todo.
const cssVars = { '--accent-rgb': '77,158,255' } as React.CSSProperties;
const WEEKDAY_LABELS = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM'];

const STATUS_STYLES: Record<string, { bg: string; text: string; border: string; barColor: string }> = {
  Pending:    { bg: 'rgba(77,158,255,0.08)',  text: 'var(--gold)', border: 'rgba(77,158,255,0.15)', barColor: 'var(--gold)' },
  Confirmed:  { bg: 'rgba(77,158,255,0.08)',  text: '#4D9EFF',     border: 'rgba(77,158,255,0.15)', barColor: '#4D9EFF' },
  Completed:  { bg: 'rgba(55,138,221,0.08)',  text: '#378ADD',     border: 'rgba(55,138,221,0.15)', barColor: '#378ADD' },
  InProgress: { bg: 'rgba(47,191,113,0.1)',   text: '#2FBF71',     border: 'rgba(47,191,113,0.2)',  barColor: '#2FBF71' },
  NoShow:     { bg: 'rgba(255,255,255,0.03)', text: 'var(--text-faint)', border: 'rgba(255,255,255,0.06)', barColor: 'var(--text-faint)' },
};

function totalPrice(appt: Appointment) {
  return (appt.servicePrice || 0) + (appt.upsellsTotal || 0);
}

export function MinhaAgendaPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [selectedDay, setSelectedDay] = useState(new Date());
  const [statusFilter, setStatusFilter] = useState<'Pending' | 'Confirmed' | 'InProgress' | 'Completed'>('Confirmed');

  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const dateStr = format(selectedDay, 'yyyy-MM-dd');

  // Query key prefixada com 'professional-agenda' de propósito: é o mesmo prefixo que
  // AtendimentoPage e MinhaAreaPage invalidam ao confirmar/iniciar/finalizar um atendimento,
  // então uma ação em qualquer uma das telas atualiza esta também na hora (senão a Agenda
  // ficava até 20s desatualizada mostrando o atendimento na aba errada).
  const { data: appts = [], isLoading } = useQuery<Appointment[]>({
    queryKey: ['professional-agenda', 'day', dateStr],
    queryFn: () => appointmentsApi.getProfessionalAgenda(dateStr),
    refetchInterval: 20000,
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ['professional-agenda'] });

  function useAgendaAction(fn: (id: string) => Promise<Appointment>, successMsg: string, errorMsg: string) {
    return useMutation({
      mutationFn: fn,
      onSuccess: () => { toast.success(successMsg); invalidate(); },
      onError: (err: unknown) => toast.error(getErrorMessage(err, errorMsg)),
    });
  }

  const confirmMutation = useAgendaAction(appointmentsApi.professionalConfirm, 'Agendamento aceito!', 'Erro ao aceitar.');
  const checkInMutation = useAgendaAction(appointmentsApi.professionalCheckIn, 'Chegada marcada.', 'Erro ao marcar chegada.');
  const callMutation = useAgendaAction(appointmentsApi.professionalCall, 'Cliente chamado.', 'Erro ao chamar cliente.');
  const noShowMutation = useAgendaAction(appointmentsApi.professionalNoShow, 'Marcado como não compareceu.', 'Erro ao marcar não compareceu.');

  const filteredAppts = appts
    .filter(a => a.status === statusFilter)
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));

  const dayMetrics = (['Pending', 'Confirmed', 'InProgress', 'Completed'] as const).map(status => ({
    status,
    count: appts.filter(a => a.status === status).length,
  }));

  const canNoShow = (a: Appointment) => getDelayDuration(a) !== null;
  // Um profissional só atende um cliente por vez — o backend já rejeita um segundo Start
  // (HasActiveAttendanceAsync), mas a Agenda tem que refletir isso ANTES do clique: com um
  // atendimento em cadeira, "Iniciar" fica bloqueado nos outros até esse ser finalizado.
  const hasActiveAttendance = appts.some(a => a.status === 'InProgress');

  const renderActions = (a: Appointment) => {
    if (a.status === 'Pending') {
      return <AppointmentActionButton icon={<CheckCircle2 size={13} />} label="Confirmar" onClick={() => confirmMutation.mutate(a.id)} loading={confirmMutation.isPending} primary />;
    }
    if (a.status === 'Confirmed' && a.operationalStage === 'AwaitingArrival') {
      return (
        <div className="flex items-center gap-2 flex-wrap justify-end">
          {canNoShow(a) && (
            <AppointmentActionButton icon={<UserX size={13} />} label="Não veio" onClick={() => noShowMutation.mutate(a.id)} loading={noShowMutation.isPending} />
          )}
          <AppointmentActionButton icon={<Clock size={13} />} label="Check-in" onClick={() => checkInMutation.mutate(a.id)} loading={checkInMutation.isPending} primary />
        </div>
      );
    }
    if (a.status === 'Confirmed' && a.operationalStage === 'Waiting') {
      return <AppointmentActionButton icon={<PhoneCall size={13} />} label="Chamar" onClick={() => callMutation.mutate(a.id)} loading={callMutation.isPending} primary />;
    }
    if (a.status === 'Confirmed' && a.operationalStage === 'Called') {
      if (hasActiveAttendance) {
        return <span className="text-[10px] font-bold text-right" style={{ color: 'var(--text-faint)' }}>Finalize o atendimento atual pra iniciar este</span>;
      }
      return <AppointmentActionButton icon={<PlayCircle size={13} />} label="Iniciar" onClick={() => navigate(`/atendimento/${a.id}`)} primary />;
    }
    if (a.status === 'InProgress') {
      return <AppointmentActionButton icon={<ArrowRight size={13} />} label="Continuar" onClick={() => navigate(`/atendimento/${a.id}`)} primary />;
    }
    return null;
  };

  return (
    <div className="min-h-screen">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">

        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6"
        >
          <h1 className="text-2xl font-bold" style={{ color: 'var(--text)', fontFamily: 'var(--font-display)' }}>
            Minha Agenda
          </h1>
          <p className="text-xs mt-1" style={{ color: 'var(--text-faint)' }}>Seus atendimentos, dia a dia.</p>
        </motion.div>

        {/* Navegação da semana */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="glass-panel p-4 mb-5"
        >
          <div className="flex items-center justify-between mb-3">
            <button onClick={() => setWeekStart(w => subWeeks(w, 1))}
              className="p-2 rounded-xl transition-all hover:bg-white/5"
              style={{ color: 'var(--text-muted)' }}>
              <ChevronLeft size={18} />
            </button>
            <span className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
              {format(weekStart, "d 'de' MMM", { locale: ptBR })} — {format(addDays(weekStart, 6), "d 'de' MMM", { locale: ptBR })}
            </span>
            <button onClick={() => setWeekStart(w => addWeeks(w, 1))}
              className="p-2 rounded-xl transition-all hover:bg-white/5"
              style={{ color: 'var(--text-muted)' }}>
              <ChevronRight size={18} />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {weekDays.map((day, i) => {
              const isSelected = isSameDay(day, selectedDay);
              const isToday = isSameDay(day, new Date());
              return (
                <button key={day.toISOString()} onClick={() => setSelectedDay(day)}
                  className={`glass-date-chip flex flex-col items-center py-2 px-0.5 sm:py-2.5 sm:px-1 ${isSelected ? 'selected' : ''}`}
                  style={cssVars}>
                  <span className="text-[8px] sm:text-[9px] font-bold uppercase tracking-wider mb-0.5" style={{ color: isSelected ? 'var(--gold)' : 'var(--text-faint)' }}>
                    {WEEKDAY_LABELS[i]}
                  </span>
                  <span className="text-base sm:text-lg font-black" style={{ color: isSelected ? 'var(--gold)' : 'var(--text-muted)' }}>
                    {format(day, 'd')}
                  </span>
                  {isToday && !isSelected && (
                    <div className="w-1.5 h-1.5 rounded-full mt-0.5" style={{ background: 'var(--gold)' }} />
                  )}
                </button>
              );
            })}
          </div>
        </motion.div>

        {/* Abas de Status */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.08 }}
          className="flex gap-2 mb-5 overflow-x-auto sm:overflow-visible -mx-4 px-4 sm:mx-0 sm:px-0"
        >
          {[
            { status: 'Pending' as const, label: 'Aguardando' },
            { status: 'Confirmed' as const, label: 'Confirmado' },
            { status: 'InProgress' as const, label: 'Realizando' },
            { status: 'Completed' as const, label: 'Finalizados' },
          ].map(({ status, label }) => {
            const active = statusFilter === status;
            const count = appts.filter(a => a.status === status).length;
            return (
              <button
                key={status}
                onClick={() => setStatusFilter(status)}
                className={`glass-date-chip flex-shrink-0 sm:flex-1 flex items-center justify-center gap-2 py-2.5 px-3 sm:px-2 whitespace-nowrap ${active ? 'selected' : ''}`}
                style={cssVars}
              >
                <span className="text-xs font-bold uppercase tracking-wide" style={{ color: active ? 'var(--gold)' : 'var(--text-muted)' }}>
                  {label}
                </span>
                {count > 0 && (
                  <span className="text-[10px] font-black w-4 h-4 rounded-full flex items-center justify-center"
                    style={{ background: active ? 'var(--gold)' : 'rgba(255,255,255,0.1)', color: active ? '#000' : 'var(--text-muted)' }}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </motion.div>

        {/* Agendamentos do dia */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="glass-panel p-6"
        >
          <h2 className="text-base font-semibold mb-4" style={{ color: 'var(--text)', fontFamily: 'var(--font-display)' }}>
            {format(selectedDay, "EEEE, d 'de' MMMM", { locale: ptBR })}
          </h2>

          {statusFilter === 'Completed' && (
            <div className="rounded-2xl p-5 mb-5" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <TrendingUp size={13} style={{ color: 'var(--gold)' }} />
                  <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-faint)' }}>Resumo do dia</span>
                </div>
                <span className="text-lg font-black" style={{ color: 'var(--gold)' }}>
                  R$ {filteredAppts.reduce((sum, a) => sum + totalPrice(a), 0).toFixed(2)}
                </span>
              </div>
              <div className="flex items-end justify-between gap-3 h-16">
                {dayMetrics.map(m => (
                  <div key={m.status} className="flex-1 flex flex-col items-center justify-end h-full">
                    <span className="text-xs font-black mb-1" style={{ color: STATUS_STYLES[m.status].barColor }}>{m.count}</span>
                    <div className="w-full h-1.5 rounded-full" style={{ background: STATUS_STYLES[m.status].barColor, opacity: m.count > 0 ? 0.85 : 0.15 }} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map(i => <div key={i} className="h-20 rounded-xl animate-pulse" style={{ background: 'rgba(255,255,255,0.04)' }} />)}
            </div>
          ) : filteredAppts.length === 0 ? (
            <div className="text-center py-14" style={{ color: 'var(--text-faint)' }}>
              <Calendar className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p className="font-medium">Nenhum atendimento nessa aba</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredAppts.map(appt => {
                const st = STATUS_STYLES[appt.status] ?? STATUS_STYLES.NoShow;
                return (
                  <motion.div
                    key={appt.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center gap-4 p-4 rounded-xl flex-wrap sm:flex-nowrap"
                    style={{ background: st.bg, border: `1px solid ${st.border}`, borderLeft: `4px solid ${st.barColor}` }}
                  >
                    <div className="text-center w-16 flex-shrink-0">
                      <p className="text-xl font-bold" style={{ color: 'var(--text)' }}>
                        {format(new Date(appt.scheduledAt), 'HH:mm')}
                      </p>
                      <p className="text-[10px]" style={{ color: 'var(--text-faint)' }}>{appt.serviceDuration}min</p>
                      <p className="text-[10px]" style={{ color: 'var(--text-faint)' }}>
                        até {format(new Date(appt.endsAt), 'HH:mm')}
                      </p>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <User size={12} style={{ color: 'var(--text-faint)' }} className="flex-shrink-0" />
                        <p className="font-semibold text-sm truncate" style={{ color: 'var(--text)' }}>{appt.clientName || 'Cliente'}</p>
                      </div>
                      {appt.clientPhone && (
                        <p className="text-[10px] ml-[18px]" style={{ color: 'var(--text-faint)' }}>{appt.clientPhone}</p>
                      )}
                      <div className="flex items-center gap-1.5 mt-0.5 ml-[18px]">
                        <Scissors size={11} style={{ color: 'var(--text-faint)' }} />
                        <p className="text-xs" style={{ color: 'var(--text-faint)' }}>{appt.serviceName}</p>
                      </div>
                      <p className="text-xs font-semibold mt-0.5 ml-[18px]" style={{ color: 'var(--gold)' }}>
                        R$ {totalPrice(appt).toFixed(2)}
                        {(appt.upsellsTotal ?? 0) > 0 && (
                          <span style={{ color: 'var(--text-faint)', fontSize: '10px' }}> (+extras)</span>
                        )}
                      </p>
                      {appt.notes && (
                        <p className="text-[10px] italic mt-1 ml-[18px]" style={{ color: 'var(--text-faint)' }}>"{appt.notes}"</p>
                      )}
                      {appt.status === 'Confirmed' && appt.operationalStage === 'Waiting' && (
                        <p className="text-[10px] mt-1 ml-[18px]" style={{ color: '#d9a949' }}>esperando há {getWaitingDuration(appt)}</p>
                      )}
                    </div>

                    <div className="flex flex-col items-end gap-2 flex-shrink-0">
                      <AppointmentStatusBadge status={appt.status === 'Confirmed' && appt.operationalStage ? appt.operationalStage : appt.status} />
                      {renderActions(appt)}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
