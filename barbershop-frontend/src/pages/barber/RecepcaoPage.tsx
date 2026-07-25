import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  UserPlus, Clock, PhoneCall, PlayCircle, UserX, XCircle, CalendarClock,
  UserCog, CheckCircle2, X, AlertTriangle, RefreshCw, Landmark,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { appointmentsApi, staffApi } from '../../api/services';
import { getErrorMessage } from '../../api/client';
import { AppointmentStatusBadge } from '../../components/appointments/AppointmentStatusBadge';
import { AppointmentRow } from '../../components/appointments/AppointmentRow';
import { AppointmentSection } from '../../components/appointments/AppointmentSection';
import { AppointmentActionButton } from '../../components/appointments/AppointmentActionButton';
import { ProfessionalPicker } from '../../components/appointments/ProfessionalPicker';
import { WalkInModal } from '../../components/appointments/WalkInModal';
import { RescheduleModal } from '../../components/appointments/RescheduleModal';
import { timeLabel, agoLabel } from '../../utils/appointmentTime';
import type { Appointment } from '../../types';
import { motion, AnimatePresence } from 'framer-motion';

export function RecepcaoPage() {
  const qc = useQueryClient();
  const today = format(new Date(), 'yyyy-MM-dd');
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [rescheduleAppt, setRescheduleAppt] = useState<Appointment | null>(null);
  const [detailAppt, setDetailAppt] = useState<Appointment | null>(null);

  const { data: context } = useQuery({ queryKey: ['staff-context'], queryFn: staffApi.getContext });

  const { data: dayAppointments, isLoading: loadingDay, isError: dayError, refetch: refetchDay } = useQuery({
    queryKey: ['appointments-barber-day', today],
    queryFn: () => appointmentsApi.getBarber(today),
    refetchInterval: 15000,
  });

  const { data: queueData, isLoading: loadingQueue, isError: queueError, refetch: refetchQueue } = useQuery({
    queryKey: ['appointments-queue', today],
    queryFn: () => appointmentsApi.getQueue(today),
    refetchInterval: 10000,
  });

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ['appointments-barber-day'] });
    qc.invalidateQueries({ queryKey: ['appointments-queue'] });
  };

  function useAction(fn: (id: string) => Promise<Appointment>, successMsg: string, errorMsg: string) {
    return useMutation({
      mutationFn: fn,
      onSuccess: () => { toast.success(successMsg); invalidateAll(); setDetailAppt(null); },
      onError: (err: any) => toast.error(getErrorMessage(err, errorMsg)),
    });
  }

  const confirmMutation = useAction(appointmentsApi.confirm, 'Agendamento confirmado.', 'Erro ao confirmar.');
  const checkInMutation = useAction(appointmentsApi.checkIn, 'Chegada marcada.', 'Erro ao marcar chegada.');
  const callMutation = useAction(appointmentsApi.call, 'Cliente chamado.', 'Erro ao chamar cliente.');
  const startMutation = useAction(appointmentsApi.start, 'Atendimento iniciado.', 'Erro ao iniciar atendimento.');
  const noShowMutation = useAction(appointmentsApi.noShow, 'Marcado como não compareceu.', 'Erro ao marcar não compareceu.');

  const cancelMutation = useMutation({
    mutationFn: (id: string) => appointmentsApi.cancel(id),
    onSuccess: () => { toast.success('Agendamento cancelado.'); invalidateAll(); setDetailAppt(null); },
    onError: (err: any) => toast.error(getErrorMessage(err, 'Erro ao cancelar.')),
  });

  const assignMutation = useMutation({
    mutationFn: ({ id, professionalId }: { id: string; professionalId: string | null }) =>
      appointmentsApi.assignProfessional(id, professionalId),
    onSuccess: (appt) => { toast.success('Profissional alterado.'); invalidateAll(); setDetailAppt(appt); },
    onError: (err: any) => toast.error(getErrorMessage(err, 'Profissional já ocupado nesse horário.')),
  });

  const list = dayAppointments ?? [];
  const proximos = list
    .filter(a => a.status === 'Pending' || (a.status === 'Confirmed' && a.operationalStage === 'AwaitingArrival'))
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  const emAtendimento = list.filter(a => a.status === 'InProgress');
  const finalizados = list
    .filter(a => a.status === 'Completed' || a.status === 'Cancelled' || a.status === 'NoShow')
    .sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt));

  const queueList = queueData ?? [];
  const aguardando = queueList.filter(a => !a.calledAt);
  const chamados = [...queueList.filter(a => a.calledAt)].sort((a, b) => (a.calledAt ?? '').localeCompare(b.calledAt ?? ''));

  const isLoading = loadingDay || loadingQueue;
  const hasError = dayError || queueError;

  return (
    <div className="min-h-screen pt-24 pb-16 px-4 sm:px-6 relative overflow-hidden font-sans">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px] -z-10" />

      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-4 mb-2">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <UserCog size={16} style={{ color: 'var(--gold)' }} />
              <span className="text-[10px] font-black uppercase tracking-widest text-zinc-550">Painel Operacional</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white uppercase tracking-wider">Recepção</h1>
            <p className="text-xs mt-1 text-zinc-400 font-medium">
              {context?.shopName ?? ''} · {format(new Date(), "EEEE, d 'de' MMMM", { locale: ptBR })}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/recepcao/central"
              className="flex items-center gap-2 text-xs font-black uppercase tracking-wider px-4 py-3 rounded-xl transition-all text-[#82BFFF] bg-[#4D9EFF]/10 border border-[#4D9EFF]/25 hover:bg-[#4D9EFF]/20"
            >
              <Landmark size={15} className="stroke-[2.5]" /> Central
            </Link>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => { refetchDay(); refetchQueue(); }}
              title="Atualizar dados"
              className="p-3 rounded-xl transition-all cursor-pointer bg-zinc-950/60 border border-zinc-900 hover:border-zinc-800 text-zinc-400 hover:text-white shadow-md"
            >
              <RefreshCw size={15} />
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setWalkInOpen(true)}
              disabled={!context}
              className="flex items-center gap-2 text-xs font-black uppercase tracking-wider px-5 py-3 rounded-xl transition-all disabled:opacity-40 text-black cursor-pointer shadow-lg hover:shadow-[var(--gold)]/10 border-none"
              style={{
                background: 'linear-gradient(135deg, var(--gold), var(--gold-deep))',
                boxShadow: '0 10px 25px -5px rgba(77, 158, 255, 0.25)'
              }}
            >
              <UserPlus size={15} className="stroke-[3]" /> 
              <span>Encaixe</span>
            </motion.button>
          </div>
        </div>

        {/* Resumo rápido */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5 my-5">
          <SummaryCard label="Próximos" value={proximos.length} color="#4D9EFF" />
          <SummaryCard label="Aguardando" value={aguardando.length} color="#f59e0b" />
          <SummaryCard label="Chamados" value={chamados.length} color="#4D9EFF" />
          <SummaryCard label="Em cadeira" value={emAtendimento.length} color="#10b981" />
          <SummaryCard label="Finalizados" value={finalizados.length} color="#8b5cf6" />
        </div>

        {hasError && (
          <div className="mb-5 rounded-[22px] p-4.5 flex items-center gap-2.5 bg-red-500/10 border border-red-500/20 shadow-lg">
            <AlertTriangle size={16} className="text-red-400 flex-shrink-0" />
            <p className="text-xs text-red-400 font-bold">Não foi possível sincronizar todos os dados da recepção. Recarregue.</p>
          </div>
        )}

        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map(i => <div key={i} className="h-24 rounded-[28px] animate-pulse bg-zinc-950/60 border border-zinc-900" />)}
          </div>
        ) : (
          <div className="space-y-6">
            <AppointmentSection title="Próximos Agendamentos" count={proximos.length} color="#4D9EFF">
              {proximos.length === 0 ? (
                <EmptyRow text="Nenhum cliente agendado por enquanto." />
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                  {proximos.map(a => (
                    <AppointmentRow
                      key={a.id}
                      onOpenDetail={() => setDetailAppt(a)}
                      time={timeLabel(a.scheduledAt)}
                      title={a.clientName}
                      subtitle={`${a.serviceName} · ${a.professionalName ?? 'Sem preferência'}`}
                      status={<AppointmentStatusBadge status={a.status === 'Pending' ? 'Pending' : (a.operationalStage ?? a.status)} />}
                      action={a.status === 'Pending' ? (
                        <AppointmentActionButton icon={<CheckCircle2 size={12} />} label="Confirmar" onClick={() => confirmMutation.mutate(a.id)} loading={confirmMutation.isPending} />
                      ) : (
                        <AppointmentActionButton icon={<Clock size={12} />} label="Chegou" onClick={() => checkInMutation.mutate(a.id)} loading={checkInMutation.isPending} />
                      )}
                    />
                  ))}
                </div>
              )}
            </AppointmentSection>

            <AppointmentSection title="Aguardando na Recepção" count={aguardando.length} color="#f59e0b">
              {aguardando.length === 0 ? (
                <EmptyRow text="Nenhum cliente aguardando na recepção." />
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                  {aguardando.map(a => (
                    <AppointmentRow
                      key={a.id}
                      onOpenDetail={() => setDetailAppt(a)}
                      time={timeLabel(a.scheduledAt)}
                      title={a.clientName}
                      subtitle={`${a.professionalName ?? 'Sem preferência'} · esperando há ${a.arrivedAt ? agoLabel(a.arrivedAt) : '—'}`}
                      action={<AppointmentActionButton icon={<PhoneCall size={12} />} label="Chamar" onClick={() => callMutation.mutate(a.id)} loading={callMutation.isPending} primary />}
                    />
                  ))}
                </div>
              )}
            </AppointmentSection>

            <AppointmentSection title="Chamados para a Cadeira" count={chamados.length} color="#4D9EFF">
              {chamados.length === 0 ? (
                <EmptyRow text="Nenhum cliente na sala de espera foi chamado ainda." />
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                  {chamados.map(a => (
                    <AppointmentRow
                      key={a.id}
                      onOpenDetail={() => setDetailAppt(a)}
                      title={a.clientName}
                      subtitle={`${a.professionalName ?? 'Sem preferência'} · chamado há ${a.calledAt ? agoLabel(a.calledAt) : '—'}`}
                      action={<AppointmentActionButton icon={<PlayCircle size={12} />} label="Iniciar" onClick={() => startMutation.mutate(a.id)} loading={startMutation.isPending} primary />}
                    />
                  ))}
                </div>
              )}
            </AppointmentSection>

            <AppointmentSection title="Em Atendimento" count={emAtendimento.length} color="#10b981">
              {emAtendimento.length === 0 ? (
                <EmptyRow text="Nenhum serviço em andamento na barbearia." />
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                  {emAtendimento.map(a => (
                    <AppointmentRow
                      key={a.id}
                      onOpenDetail={() => setDetailAppt(a)}
                      title={a.clientName}
                      subtitle={`${a.professionalName ?? '—'} · ${a.startedAt ? `${agoLabel(a.startedAt)} em atendimento` : ''}`}
                      status={<AppointmentStatusBadge status="InProgress" />}
                    />
                  ))}
                </div>
              )}
            </AppointmentSection>

            <AppointmentSection title="Concluídos Hoje" count={finalizados.length} color="#8b5cf6">
              {finalizados.length === 0 ? (
                <EmptyRow text="Nenhum agendamento finalizado ainda hoje." />
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
                  {finalizados.map(a => (
                    <AppointmentRow
                      key={a.id}
                      time={timeLabel(a.scheduledAt)}
                      title={a.clientName}
                      subtitle={`${a.serviceName} · ${a.professionalName ?? '—'}`}
                      status={<AppointmentStatusBadge status={a.status} />}
                    />
                  ))}
                </div>
              )}
            </AppointmentSection>
          </div>
        )}
      </div>

      {walkInOpen && context && (
        <WalkInModal
          context="Reception"
          barberProfileId={context.barberProfileId}
          professionals={context.professionals}
          onClose={() => setWalkInOpen(false)}
          onCreated={() => { setWalkInOpen(false); invalidateAll(); }}
        />
      )}

      {rescheduleAppt && (
        <RescheduleModal
          appointment={rescheduleAppt}
          onClose={() => setRescheduleAppt(null)}
          onRescheduled={() => { setRescheduleAppt(null); setDetailAppt(null); invalidateAll(); }}
        />
      )}

      <AnimatePresence>
        {detailAppt && context && (
          <DetailModal
            appt={detailAppt}
            professionals={context.professionals}
            onClose={() => setDetailAppt(null)}
            onConfirm={() => confirmMutation.mutate(detailAppt.id)}
            onCheckIn={() => checkInMutation.mutate(detailAppt.id)}
            onCall={() => callMutation.mutate(detailAppt.id)}
            onStart={() => startMutation.mutate(detailAppt.id)}
            onNoShow={() => noShowMutation.mutate(detailAppt.id)}
            onCancel={() => cancelMutation.mutate(detailAppt.id)}
            onReschedule={() => { setRescheduleAppt(detailAppt); setDetailAppt(null); }}
            onAssign={(professionalId) => assignMutation.mutate({ id: detailAppt.id, professionalId })}
            busy={confirmMutation.isPending || checkInMutation.isPending || callMutation.isPending || startMutation.isPending || noShowMutation.isPending || cancelMutation.isPending || assignMutation.isPending}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function SummaryCard({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="rounded-[24px] bg-zinc-950/60 border border-zinc-900 p-4.5 shadow-xl backdrop-blur-xl relative overflow-hidden font-sans">
      <div className="absolute top-0 left-[20%] right-[20%] h-[1px]" style={{
        background: `linear-gradient(90deg, transparent, ${color}30, transparent)`,
      }} />
      <p className="text-2xl font-black text-white">{value}</p>
      <p className="text-[10px] font-black uppercase tracking-widest mt-1" style={{ color }}>{label}</p>
    </div>
  );
}

function EmptyRow({ text }: { text: string }) {
  return (
    <div className="rounded-[26px] p-5 text-center bg-zinc-950/40 border border-dashed border-zinc-900 backdrop-blur-xl">
      <p className="text-xs text-zinc-600 font-medium font-sans">{text}</p>
    </div>
  );
}

interface DetailModalProps {
  appt: Appointment;
  professionals: { id: string; name: string; photoUrl?: string }[];
  onClose: () => void;
  onConfirm: () => void;
  onCheckIn: () => void;
  onCall: () => void;
  onStart: () => void;
  onNoShow: () => void;
  onCancel: () => void;
  onReschedule: () => void;
  onAssign: (professionalId: string | null) => void;
  busy: boolean;
}

function DetailModal({ appt, professionals, onClose, onConfirm, onCheckIn, onCall, onStart, onNoShow, onCancel, onReschedule, onAssign, busy }: DetailModalProps) {
  const [reassigning, setReassigning] = useState(false);
  const canCancel = appt.status !== 'Completed' && appt.status !== 'Cancelled' && appt.status !== 'NoShow';
  const canNoShow = appt.status === 'Confirmed';
  const canReschedule = appt.status !== 'Completed' && appt.status !== 'Cancelled';

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" onClick={onClose}>
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/90 backdrop-blur-md"
      />
      
      {/* Modal Card */}
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 20 }}
        transition={{ type: 'spring', damping: 26, stiffness: 260 }}
        className="w-full max-w-md rounded-[36px] bg-zinc-950/95 border border-zinc-900 p-6 sm:p-7 max-h-[90vh] overflow-y-auto z-10 shadow-3xl relative overflow-hidden font-sans"
        onClick={e => e.stopPropagation()}
        style={{
          boxShadow: '0 30px 60px -15px rgba(0, 0, 0, 0.95), 0 0 40px rgba(77, 158, 255, 0.15)'
        }}
      >
        {/* Glow Line Sheen */}
        <div className="absolute top-0 left-0 right-0 h-[1.5px]" style={{
          background: 'linear-gradient(90deg, transparent, rgba(77, 158, 255, 0.4), transparent)',
        }} />

        <div className="flex items-center justify-between mb-6">
          <h2 className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-550 font-sans">Detalhes do Agendamento</h2>
          <button onClick={onClose} className="w-8 h-8 rounded-xl bg-zinc-900/60 border border-zinc-850 hover:border-zinc-700 text-zinc-500 hover:text-white flex items-center justify-center cursor-pointer transition-colors bg-transparent"><X size={15} /></button>
        </div>

        <div className="mb-6 font-sans">
          <p className="text-xl sm:text-2xl font-black text-white uppercase tracking-wider">{appt.clientName}</p>
          <p className="text-xs text-zinc-500 font-bold font-sans mt-1">{appt.clientPhone}</p>
          <div className="flex items-center gap-2 mt-3.5">
            <AppointmentStatusBadge status={appt.status === 'Confirmed' && appt.operationalStage ? appt.operationalStage : appt.status} />
          </div>
        </div>

        {/* Details Glass Block */}
        <div className="space-y-4 text-xs mb-6.5 font-sans bg-zinc-950/70 border border-zinc-900 p-5 rounded-[26px] shadow-inner relative overflow-hidden">
          <div className="absolute top-0 left-[20%] right-[20%] h-[1px]" style={{
            background: 'linear-gradient(90deg, transparent, rgba(77, 158, 255, 0.1), transparent)',
          }} />
          
          <div className="flex justify-between items-center"><span className="font-black text-zinc-550 uppercase tracking-widest text-[9px]">Serviço</span><span className="text-white font-black uppercase tracking-wider">{appt.serviceName}</span></div>
          <div className="flex justify-between items-center"><span className="font-black text-zinc-550 uppercase tracking-widest text-[9px]">Horário</span><span className="text-white font-black uppercase tracking-wider">{timeLabel(appt.scheduledAt)}</span></div>
          <div className="flex justify-between items-center">
            <span className="font-black text-zinc-550 uppercase tracking-widest text-[9px]">Profissional</span>
            <button onClick={() => setReassigning(v => !v)} className="text-[10px] font-black text-[var(--gold)] hover:text-[#82BFFF] flex items-center gap-1 cursor-pointer bg-transparent border-none uppercase tracking-wider">
              <UserCog size={12} /> {appt.professionalName ?? 'Sem preferência'}
            </button>
          </div>
          {reassigning && (
            <div className="pt-3 border-t border-zinc-900 mt-2">
              <ProfessionalPicker
                professionals={professionals}
                value={appt.professionalId ?? null}
                onChange={(id) => { onAssign(id); setReassigning(false); }}
                allowNoneLabel="Sem preferência"
                disabled={busy}
              />
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3">
          {appt.status === 'Pending' && (
            <ModalActionButton icon={<CheckCircle2 size={14} />} label="Confirmar agendamento" onClick={onConfirm} disabled={busy} primary />
          )}
          {appt.status === 'Confirmed' && appt.operationalStage === 'AwaitingArrival' && (
            <ModalActionButton icon={<Clock size={14} />} label="Marcar chegada" onClick={onCheckIn} disabled={busy} primary />
          )}
          {appt.status === 'Confirmed' && appt.operationalStage === 'Waiting' && (
            <ModalActionButton icon={<PhoneCall size={14} />} label="Chamar cliente" onClick={onCall} disabled={busy} primary />
          )}
          {appt.status === 'Confirmed' && appt.operationalStage === 'Called' && (
            <ModalActionButton icon={<PlayCircle size={14} />} label="Iniciar atendimento" onClick={onStart} disabled={busy} primary />
          )}
          {canReschedule && (
            <ModalActionButton icon={<CalendarClock size={14} />} label="Reagendar" onClick={onReschedule} disabled={busy} />
          )}
          {canNoShow && (
            <ModalActionButton icon={<UserX size={14} />} label="Marcar não compareceu" onClick={onNoShow} disabled={busy} />
          )}
          {canCancel && (
            <ModalActionButton icon={<XCircle size={14} />} label="Cancelar agendamento" onClick={onCancel} disabled={busy} danger />
          )}
        </div>
      </motion.div>
    </div>
  );
}

function ModalActionButton({ icon, label, onClick, disabled, primary, danger }: { icon: React.ReactNode; label: string; onClick: () => void; disabled?: boolean; primary?: boolean; danger?: boolean }) {
  const style = primary
    ? { background: 'linear-gradient(135deg, var(--gold), var(--gold-deep))', color: '#000', boxShadow: '0 10px 25px -5px rgba(77, 158, 255, 0.35)', border: 'none' }
    : danger
      ? { background: 'rgba(239,68,68,0.06)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.2)' }
      : { background: 'rgba(255,255,255,0.03)', color: '#e4e4e7', border: '1px solid rgba(255,255,255,0.08)' };
  return (
    <motion.button
      whileHover={{ scale: 1.02, y: -1 }}
      whileTap={{ scale: 0.98 }}
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl text-xs font-black uppercase tracking-widest transition-all disabled:opacity-40 cursor-pointer"
      style={style}
    >
      {icon} 
      <span>{label}</span>
    </motion.button>
  );
}
