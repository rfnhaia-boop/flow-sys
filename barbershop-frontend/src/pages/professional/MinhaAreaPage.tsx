import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Loader2, User, Scissors, Calendar, DollarSign, Users, TrendingUp,
  Clock, Camera, ImagePlus, X, Percent, UserPlus, PhoneCall, PlayCircle,
  CheckCircle2, UserX, ArrowRight, CalendarX2, AlertTriangle,
} from 'lucide-react';
import { professionalsApi, appointmentsApi } from '../../api/services';
import { getErrorMessage } from '../../api/client';
import { useAuth } from '../../contexts/AuthContext';
import { AppointmentStatusBadge } from '../../components/appointments/AppointmentStatusBadge';
import { AppointmentRow } from '../../components/appointments/AppointmentRow';
import { AppointmentSection } from '../../components/appointments/AppointmentSection';
import { AppointmentActionButton } from '../../components/appointments/AppointmentActionButton';
import { WalkInModal } from '../../components/appointments/WalkInModal';
import {
  timeLabel, agoLabel, getWaitingDuration, getDelayDuration,
  sortByOperationalPriority, getOperationalPriority,
} from '../../utils/appointmentTime';
import type { Appointment } from '../../types';
import toast from 'react-hot-toast';

export function MinhaAreaPage() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);

  const { data: me, isLoading: meLoading } = useQuery({
    queryKey: ['professional-me'],
    queryFn: () => professionalsApi.getMe(),
  });

  const { data: stats } = useQuery({
    queryKey: ['professional-stats', me?.id],
    queryFn: () => professionalsApi.getStats(me!.id),
    enabled: !!me?.id,
  });

  const { data: agenda, isLoading: agendaLoading, isError: agendaError, refetch: refetchAgenda } = useQuery({
    queryKey: ['professional-agenda'],
    queryFn: () => appointmentsApi.getProfessionalAgenda(),
    enabled: !!me?.id,
    refetchInterval: 30000,
  });

  const { data: photos } = useQuery({
    queryKey: ['professional-photos', me?.id],
    queryFn: () => professionalsApi.getPhotos(me!.id),
    enabled: !!me?.id,
  });

  const uploadMutation = useMutation({
    mutationFn: (file: File) => professionalsApi.uploadPhoto(me!.id, file),
    onSuccess: () => { toast.success('Foto adicionada!'); qc.invalidateQueries({ queryKey: ['professional-photos', me?.id] }); },
    onError: () => toast.error('Erro ao subir foto.'),
  });

  const deletePhotoMutation = useMutation({
    mutationFn: (photoId: string) => professionalsApi.deletePhoto(me!.id, photoId),
    onSuccess: () => { toast.success('Foto removida.'); qc.invalidateQueries({ queryKey: ['professional-photos', me?.id] }); },
    onError: () => toast.error('Erro ao remover foto.'),
  });

  const invalidateAgenda = () => qc.invalidateQueries({ queryKey: ['professional-agenda'] });

  function useAgendaAction(fn: (id: string) => Promise<Appointment>, successMsg: string, errorMsg: string) {
    return useMutation({
      mutationFn: fn,
      onSuccess: () => { toast.success(successMsg); invalidateAgenda(); },
      onError: (err: any) => toast.error(getErrorMessage(err, errorMsg)),
    });
  }

  const confirmMutation = useAgendaAction(appointmentsApi.professionalConfirm, 'Agendamento aceito!', 'Erro ao aceitar.');
  const checkInMutation = useAgendaAction(appointmentsApi.professionalCheckIn, 'Chegada marcada.', 'Erro ao marcar chegada.');
  const callMutation = useAgendaAction(appointmentsApi.professionalCall, 'Cliente chamado.', 'Erro ao chamar cliente.');
  const noShowMutation = useAgendaAction(appointmentsApi.professionalNoShow, 'Marcado como não compareceu.', 'Erro ao marcar não compareceu.');

  const [walkInOpen, setWalkInOpen] = useState(false);

  if (meLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="animate-spin" size={28} style={{ color: 'var(--text-faint)' }} />
      </div>
    );
  }

  if (!me) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p style={{ color: 'var(--text-faint)' }}>Não foi possível carregar seus dados.</p>
      </div>
    );
  }

  const cards = stats ? [
    { label: 'Atendimentos (mês)', value: stats.completedThisMonth, icon: Calendar, color: '#4D9EFF' },
    { label: 'Faturamento (mês)', value: `R$ ${stats.revenueThisMonth.toFixed(2)}`, icon: DollarSign, color: '#2FBF71' },
    { label: 'Clientes atendidos', value: stats.clientsServed, icon: Users, color: '#378ADD' },
    { label: 'Faturamento total', value: `R$ ${stats.revenueTotal.toFixed(2)}`, icon: TrendingUp, color: '#c9a35a' },
  ] : [];

  // Entrega 3, Bloco 2.16 — Operação do Dia do profissional. Toda a lista já vem escopada só a
  // ele (GetProfessionalAppointmentsAsync filtra por professional.Id no backend), então não
  // precisa de um endpoint de fila à parte como a Recepção: dá pra derivar tudo aqui.
  const list = agenda ?? [];
  const active = list.filter(a => a.status !== 'Completed' && a.status !== 'Cancelled' && a.status !== 'NoShow');
  const finalizados = list
    .filter(a => a.status === 'Completed' || a.status === 'NoShow')
    .sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt));

  const prioritized = sortByOperationalPriority(active);
  const destaque = prioritized[0];

  const emAtendimento = active.filter(a => a.status === 'InProgress' && a.id !== destaque?.id);
  const chamados = active.filter(a => a.status === 'Confirmed' && a.operationalStage === 'Called' && a.id !== destaque?.id);
  const aguardando = active.filter(a => a.status === 'Confirmed' && a.operationalStage === 'Waiting' && a.id !== destaque?.id);
  const proximos = active
    .filter(a => (a.status === 'Pending' || (a.status === 'Confirmed' && a.operationalStage === 'AwaitingArrival')) && a.id !== destaque?.id)
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));

  // Só oferece "não compareceu" quando o horário já passou, o cliente não chegou e o atendimento
  // não começou — nunca solta em qualquer card só porque o status é Confirmed.
  const canNoShow = (a: Appointment) => getDelayDuration(a) !== null;

  const rowFor = (a: Appointment) => {
    const subtitleParts = [a.serviceName];
    if (getOperationalPriority(a) === 2) subtitleParts.push(`esperando há ${getWaitingDuration(a)}`);
    else if (a.operationalStage === 'Called' && a.calledAt) subtitleParts.push(`chamado há ${agoLabel(a.calledAt)}`);
    else if (getDelayDuration(a)) subtitleParts.push(`atrasado há ${getDelayDuration(a)}`);

    let action: React.ReactNode = null;
    if (a.status === 'Pending') {
      action = <AppointmentActionButton icon={<CheckCircle2 size={12} />} label="Confirmar" onClick={() => confirmMutation.mutate(a.id)} loading={confirmMutation.isPending} primary />;
    } else if (a.status === 'Confirmed' && a.operationalStage === 'AwaitingArrival') {
      action = (
        <div className="flex items-center gap-2 flex-wrap">
          {canNoShow(a) && (
            <AppointmentActionButton icon={<UserX size={12} />} label="Não veio" onClick={() => noShowMutation.mutate(a.id)} loading={noShowMutation.isPending} />
          )}
          <AppointmentActionButton icon={<Clock size={12} />} label="Check-in" onClick={() => checkInMutation.mutate(a.id)} loading={checkInMutation.isPending} primary />
        </div>
      );
    } else if (a.status === 'Confirmed' && a.operationalStage === 'Waiting') {
      action = <AppointmentActionButton icon={<PhoneCall size={12} />} label="Chamar" onClick={() => callMutation.mutate(a.id)} loading={callMutation.isPending} primary />;
    } else if (a.status === 'Confirmed' && a.operationalStage === 'Called') {
      action = <AppointmentActionButton icon={<PlayCircle size={12} />} label="Iniciar" onClick={() => navigate(`/atendimento/${a.id}`)} primary />;
    } else if (a.status === 'InProgress') {
      action = <AppointmentActionButton icon={<ArrowRight size={12} />} label="Continuar" onClick={() => navigate(`/atendimento/${a.id}`)} primary />;
    }

    return (
      <AppointmentRow
        key={a.id}
        time={timeLabel(a.scheduledAt)}
        title={a.clientName || 'Cliente'}
        subtitle={subtitleParts.filter(Boolean).join(' · ')}
        status={<AppointmentStatusBadge status={a.status === 'Confirmed' && a.operationalStage ? a.operationalStage : a.status} />}
        action={action}
      />
    );
  };

  return (
    <div className="min-h-screen pt-24 pb-16 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl overflow-hidden flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(77,158,255,0.15)' }}>
              {me.photoUrl ? (
                <img src={me.photoUrl} alt={me.name} className="w-full h-full object-cover" />
              ) : (
                <User size={20} style={{ color: '#4D9EFF' }} />
              )}
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <Scissors size={11} style={{ color: '#4D9EFF' }} />
                <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: '#4D9EFF' }}>Sua área</span>
              </div>
              <h1 className="text-lg font-black text-white leading-tight">{me.name}</h1>
              <p className="text-[11px]" style={{ color: 'var(--text-faint)' }}>{me.shopName}</p>
            </div>
          </div>
          <button
            onClick={() => logout()}
            className="text-xs font-bold px-3 py-2 rounded-xl transition-all flex-shrink-0"
            style={{ background: 'rgba(255,255,255,0.06)', color: 'var(--text-muted)', border: '1px solid rgba(255,255,255,0.1)' }}
          >
            Sair
          </button>
        </div>

        {/* Ganhos */}
        {stats && (stats.serviceEarnings > 0 || stats.productCommissionPercent > 0) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
            {stats.serviceEarnings > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-2xl p-4 flex items-center gap-3"
                style={{ background: 'linear-gradient(135deg, rgba(77,158,255,0.15), rgba(77,158,255,0.05))', border: '1px solid rgba(77,158,255,0.25)' }}
              >
                <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(77,158,255,0.2)' }}>
                  <Scissors size={16} style={{ color: '#4D9EFF' }} />
                </div>
                <div>
                  <p className="text-lg font-black text-white leading-none">R$ {stats.serviceEarnings.toFixed(2)}</p>
                  <p className="text-[11px] mt-1" style={{ color: 'var(--text-faint)' }}>Seu ganho em serviços ({stats.serviceCommissionPercent}%)</p>
                </div>
              </motion.div>
            )}

            {stats.productCommissionPercent > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl p-4 flex items-center gap-3"
            style={{ background: 'linear-gradient(135deg, rgba(47,191,113,0.15), rgba(47,191,113,0.05))', border: '1px solid rgba(47,191,113,0.25)' }}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(47,191,113,0.2)' }}>
                <Percent size={16} style={{ color: '#2FBF71' }} />
              </div>
              <div>
                <p className="text-lg font-black text-white leading-none">R$ {stats.commissionEarned.toFixed(2)}</p>
                <p className="text-[11px] mt-1" style={{ color: 'var(--text-faint)' }}>Sua comissão em produtos ({stats.productCommissionPercent}%)</p>
              </div>
            </div>
          </motion.div>
            )}
          </div>
        )}

        {/* Stat cards */}
        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
            {cards.map((c, i) => (
              <motion.div
                key={c.label}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="rounded-2xl p-4"
                style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', backdropFilter: 'blur(12px)' }}
              >
                <c.icon size={16} style={{ color: c.color }} className="mb-2" />
                <p className="text-lg font-black text-white">{c.value}</p>
                <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-faint)' }}>{c.label}</p>
              </motion.div>
            ))}
          </div>
        )}

        {/* Operação do dia */}
        <div className="mb-8 font-sans">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <Clock size={14} style={{ color: '#4D9EFF' }} />
              <h2 className="text-sm font-bold text-white">Hoje</h2>
            </div>
            <button
              onClick={() => setWalkInOpen(true)}
              className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider px-3 py-2 rounded-lg transition-all"
              style={{ background: '#4D9EFF', color: '#fff' }}
            >
              <UserPlus size={12} />
              Novo Atendimento
            </button>
          </div>

          {agendaError && (
            <div className="mb-4 rounded-2xl p-4 flex items-center gap-2.5" style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)' }}>
              <AlertTriangle size={16} className="flex-shrink-0" style={{ color: '#ef4444' }} />
              <p className="text-xs font-bold" style={{ color: '#ef4444' }}>Não foi possível sincronizar sua agenda. <button onClick={() => refetchAgenda()} className="underline">Recarregar</button></p>
            </div>
          )}

          {agendaLoading ? (
            <div className="space-y-3">
              {[1, 2].map(i => <div key={i} className="h-20 rounded-2xl animate-pulse" style={{ background: 'rgba(255,255,255,0.04)' }} />)}
            </div>
          ) : !destaque ? (
            <div className="rounded-2xl p-6 text-center flex flex-col items-center gap-2" style={{ background: 'rgba(15, 15, 15, 0.55)', border: '1px solid rgba(255,255,255,0.08)', backdropFilter: 'blur(16px)' }}>
              <CalendarX2 size={18} style={{ color: 'var(--text-faint)' }} />
              <p className="text-xs" style={{ color: 'var(--text-faint)' }}>Nenhum atendimento pendente hoje.</p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Próximo cliente em destaque */}
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: '#f0b93f' }}>Próximo cliente</p>
                {rowFor(destaque)}
              </div>

              {emAtendimento.length > 0 && (
                <AppointmentSection title="Em atendimento" count={emAtendimento.length} color="#2FBF71">
                  <div className="space-y-3">{emAtendimento.map(rowFor)}</div>
                </AppointmentSection>
              )}

              {chamados.length > 0 && (
                <AppointmentSection title="Chamado" count={chamados.length} color="#f0b93f">
                  <div className="space-y-3">{chamados.map(rowFor)}</div>
                </AppointmentSection>
              )}

              {aguardando.length > 0 && (
                <AppointmentSection title="Aguardando" count={aguardando.length} color="#d9a949">
                  <div className="space-y-3">{aguardando.map(rowFor)}</div>
                </AppointmentSection>
              )}

              {proximos.length > 0 && (
                <AppointmentSection title="Próximos horários" count={proximos.length} color="#4D9EFF">
                  <div className="space-y-3">{proximos.map(rowFor)}</div>
                </AppointmentSection>
              )}
            </div>
          )}

          {finalizados.length > 0 && (
            <div className="mt-6">
              <AppointmentSection title="Finalizados hoje" count={finalizados.length} color="#8b5cf6">
                <div className="space-y-3">
                  {finalizados.map(a => (
                    <AppointmentRow
                      key={a.id}
                      time={timeLabel(a.scheduledAt)}
                      title={a.clientName || 'Cliente'}
                      subtitle={a.serviceName}
                      status={<AppointmentStatusBadge status={a.status} />}
                    />
                  ))}
                </div>
              </AppointmentSection>
            </div>
          )}
        </div>

        {/* Portfólio */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Camera size={14} style={{ color: '#4D9EFF' }} />
              <h2 className="text-sm font-bold text-white">Meu portfólio</h2>
              <span className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: 'rgba(255,255,255,0.06)', color: 'var(--text-faint)' }}>{photos?.length || 0}</span>
            </div>
            <button
              onClick={() => fileRef.current?.click()}
              disabled={uploadMutation.isPending}
              className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider px-3 py-1.5 rounded-lg transition-all disabled:opacity-50"
              style={{ background: 'rgba(77,158,255,0.15)', color: '#4D9EFF', border: '1px solid rgba(77,158,255,0.3)' }}
            >
              {uploadMutation.isPending ? <Loader2 size={12} className="animate-spin" /> : <ImagePlus size={12} />}
              Adicionar foto
            </button>
            <input
              ref={fileRef} type="file" accept="image/*" className="hidden"
              onChange={e => { const f = e.target.files?.[0]; if (f) uploadMutation.mutate(f); }}
            />
          </div>
          {!photos?.length ? (
            <div className="rounded-2xl p-6 text-center" style={{ background: 'rgba(15, 15, 15, 0.55)', border: '1px solid rgba(255,255,255,0.08)', backdropFilter: 'blur(16px)' }}>
              <p className="text-xs" style={{ color: 'var(--text-faint)' }}>Sem fotos ainda. Adicione seus trabalhos pra clientes verem ao te escolher.</p>
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {photos.map(photo => (
                <div key={photo.id} className="relative aspect-square rounded-xl overflow-hidden group" style={{ border: '1px solid rgba(255,255,255,0.1)' }}>
                  <img src={photo.url} alt="" className="w-full h-full object-cover" />
                  <button
                    onClick={() => { if (confirm('Remover essa foto?')) deletePhotoMutation.mutate(photo.id); }}
                    className="absolute top-1 right-1 w-6 h-6 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                    style={{ background: 'rgba(0,0,0,0.7)' }}
                  >
                    <X size={12} className="text-white" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {walkInOpen && (
        <WalkInModal
          context="Professional"
          barberProfileId={me.barberProfileId}
          onClose={() => setWalkInOpen(false)}
          onCreated={(appt) => { setWalkInOpen(false); invalidateAgenda(); navigate(`/atendimento/${appt.id}`); }}
        />
      )}
    </div>
  );
}
