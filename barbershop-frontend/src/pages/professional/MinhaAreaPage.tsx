import { useRef, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Loader2, User, Scissors, Calendar, DollarSign, Users, TrendingUp,
  Clock, Camera, ImagePlus, X, Percent, UserPlus, PhoneCall, PlayCircle,
  CheckCircle2, UserX, ArrowRight, CalendarX2, AlertTriangle, Coffee, Moon, Sun, ChevronDown, ChevronUp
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
import { OperationStatusBanner } from '../../components/controle/lifecycle/OperationStatusBanner';

export function MinhaAreaPage() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);

  // Estados locais para Modo Pausa e recolhimento de seções
  const [statusDropdownOpen, setStatusDropdownOpen] = useState(false);
  const [showFinance, setShowFinance] = useState(false);
  const [showPortfolio, setShowPortfolio] = useState(false);
  const [walkInOpen, setWalkInOpen] = useState(false);

  const { data: me, isLoading: meLoading } = useQuery({
    queryKey: ['professional-me'],
    queryFn: () => professionalsApi.getMe(),
  });

  const statusMutation = useMutation({
    mutationFn: (status: 'Offline' | 'Available' | 'Paused') => professionalsApi.setMyOperationalStatus(status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['professional-me'] });
      qc.invalidateQueries({ queryKey: ['staff-context'] });
      setStatusDropdownOpen(false);
    },
    onError: (err: unknown) => toast.error(getErrorMessage(err, 'Não foi possível atualizar seu status.')),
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

  if (meLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="animate-spin text-[var(--gold)]" size={28} />
      </div>
    );
  }

  if (!me) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-sm text-zinc-550 font-sans">Não foi possível carregar os dados do profissional.</p>
      </div>
    );
  }

  const statusProf = me.operationalStatus;

  // Lista e derivação operacional rápida do dia
  const list = agenda ?? [];
  const active = list.filter(a => a.status !== 'Completed' && a.status !== 'Cancelled' && a.status !== 'NoShow');
  const finalizados = list
    .filter(a => a.status === 'Completed' || a.status === 'NoShow')
    .sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt));

  const totalHoje = list.length;
  const concluidoHoje = list.filter(a => a.status === 'Completed').length;
  const emAtendimentoHoje = list.filter(a => a.status === 'InProgress').length;
  const restanteHoje = active.filter(a => a.status !== 'InProgress').length;

  const prioritized = sortByOperationalPriority(active);
  const destaque = prioritized[0];

  const emAtendimento = active.filter(a => a.status === 'InProgress' && a.id !== destaque?.id);
  const chamados = active.filter(a => a.status === 'Confirmed' && a.operationalStage === 'Called' && a.id !== destaque?.id);
  const aguardando = active.filter(a => a.status === 'Confirmed' && a.operationalStage === 'Waiting' && a.id !== destaque?.id);
  const proximos = active
    .filter(a => (a.status === 'Pending' || (a.status === 'Confirmed' && a.operationalStage === 'AwaitingArrival')) && a.id !== destaque?.id)
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));

  const canNoShow = (a: Appointment) => getDelayDuration(a) !== null;
  // Só um atendimento em cadeira por vez — o backend já rejeita um segundo Start, mas a lista
  // tem que bloquear "Iniciar" nos outros chamados enquanto o atual não for finalizado.
  const hasActiveAttendance = list.some(a => a.status === 'InProgress');

  const renderActions = (a: Appointment) => {
    if (a.status === 'Pending') {
      return <AppointmentActionButton icon={<CheckCircle2 size={12} />} label="Confirmar" onClick={() => confirmMutation.mutate(a.id)} loading={confirmMutation.isPending} primary />;
    }
    if (a.status === 'Confirmed' && a.operationalStage === 'AwaitingArrival') {
      return (
        <div className="flex items-center gap-2 flex-wrap justify-end">
          {canNoShow(a) && (
            <AppointmentActionButton icon={<UserX size={12} />} label="Não veio" onClick={() => noShowMutation.mutate(a.id)} loading={noShowMutation.isPending} />
          )}
          <AppointmentActionButton icon={<Clock size={12} />} label="Check-in" onClick={() => checkInMutation.mutate(a.id)} loading={checkInMutation.isPending} primary />
        </div>
      );
    }
    if (a.status === 'Confirmed' && a.operationalStage === 'Waiting') {
      return <AppointmentActionButton icon={<PhoneCall size={12} />} label="Chamar" onClick={() => callMutation.mutate(a.id)} loading={callMutation.isPending} primary />;
    }
    if (a.status === 'Confirmed' && a.operationalStage === 'Called') {
      if (hasActiveAttendance) {
        return <span className="text-[10px] font-bold text-right" style={{ color: 'var(--text-faint)' }}>Finalize o atual pra iniciar</span>;
      }
      return <AppointmentActionButton icon={<PlayCircle size={12} />} label="Iniciar" onClick={() => navigate(`/atendimento/${a.id}`)} primary />;
    }
    if (a.status === 'InProgress') {
      return <AppointmentActionButton icon={<ArrowRight size={12} />} label="Continuar" onClick={() => navigate(`/atendimento/${a.id}`)} primary />;
    }
    return null;
  };

  const rowFor = (a: Appointment) => (
    <AppointmentRow
      key={a.id}
      time={timeLabel(a.scheduledAt)}
      title={a.clientName || 'Cliente'}
      subtitle={`${a.serviceName}${a.status === 'Confirmed' && a.operationalStage === 'Waiting' ? ` · esperando há ${getWaitingDuration(a)}` : ''}`}
      status={<AppointmentStatusBadge status={a.status === 'Confirmed' && a.operationalStage ? a.operationalStage : a.status} />}
      action={renderActions(a)}
    />
  );

  return (
    <div className="min-h-screen pt-24 pb-16 px-4 sm:px-6 relative overflow-hidden font-sans">
      {/* Enhanced dark contrast layer over photo background */}
      <div className="absolute inset-0 bg-black/85 backdrop-blur-[3px] -z-10" />

      {/* Main Responsive Grid Layout */}
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start font-sans">
        <div className="col-span-full"><OperationStatusBanner /></div>

        {/* LEFT COLUMN (Desktop: Stats & Pausa Selector / Mobile: Top profile) */}
        <div className="lg:col-span-4 space-y-5">
          {/* Profile Card & Modo Pausa */}
          <div className="rounded-[28px] bg-zinc-950/75 border border-zinc-900 p-5 backdrop-blur-xl shadow-2xl relative overflow-hidden font-sans">
            <div className="absolute top-0 left-0 right-0 h-[1px]" style={{
              background: 'linear-gradient(90deg, transparent, rgba(77, 158, 255, 0.2), transparent)',
            }} />

            <div className="flex items-center justify-between mb-4.5">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl overflow-hidden flex items-center justify-center flex-shrink-0 border-2" style={{ borderColor: 'var(--gold-line)' }}>
                  {me.photoUrl ? (
                    <img src={me.photoUrl} alt={me.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-black font-black text-base"
                      style={{ background: 'linear-gradient(135deg, var(--gold), var(--gold-deep))' }}>
                      {me.name?.[0]?.toUpperCase()}
                    </div>
                  )}
                </div>
                <div>
                  <h1 className="text-sm font-black text-white uppercase tracking-wider leading-tight">{me.name}</h1>
                  <p className="text-[10px] text-zinc-550 font-medium">{me.shopName}</p>
                </div>
              </div>
              
              {/* Modo Pausa Dropdown */}
              <div className="relative">
                <button
                  onClick={() => setStatusDropdownOpen(!statusDropdownOpen)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest cursor-pointer transition-all border shadow-sm"
                  style={{
                    backgroundColor: statusProf === 'Available' ? 'rgba(16, 185, 129, 0.08)' : statusProf === 'Paused' ? 'rgba(245, 158, 11, 0.08)' : 'rgba(39, 39, 42, 0.6)',
                    borderColor: statusProf === 'Available' ? 'rgba(16, 185, 129, 0.2)' : statusProf === 'Paused' ? 'rgba(245, 158, 11, 0.2)' : 'rgba(63, 63, 70, 0.5)',
                    color: statusProf === 'Available' ? '#10b981' : statusProf === 'Paused' ? '#f59e0b' : '#a1a1aa'
                  }}
                >
                  <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ backgroundColor: statusProf === 'Available' ? '#10b981' : statusProf === 'Paused' ? '#f59e0b' : '#a1a1aa' }} />
                  <span>{statusProf === 'Available' ? 'Ativo' : statusProf === 'Paused' ? 'Pausa' : 'Offline'}</span>
                  <ChevronDown size={11} />
                </button>
                
                <AnimatePresence>
                  {statusDropdownOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 5 }}
                      className="absolute right-0 mt-2 w-36 bg-zinc-950 border border-zinc-900 rounded-2xl p-1.5 z-40 shadow-2xl backdrop-blur-2xl"
                    >
                      {[
                        { key: 'Available' as const, label: 'Iniciar operação', icon: <Sun size={11} />, color: '#10b981' },
                        { key: 'Paused' as const, label: 'Entrar em pausa', icon: <Coffee size={11} />, color: '#f59e0b' },
                        { key: 'Offline' as const, label: 'Encerrar operação', icon: <Moon size={11} />, color: '#a1a1aa' }
                      ].map(st => (
                        <button
                          key={st.key}
                          disabled={statusMutation.isPending || statusProf === st.key}
                          onClick={() => statusMutation.mutate(st.key)}
                          className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest text-left hover:bg-white/[0.03] text-zinc-300 transition-colors border-none cursor-pointer"
                        >
                          <span style={{ color: st.color }}>{st.icon}</span>
                          <span>{st.label}</span>
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Compact Daily Progress Tracker */}
            <div className="pt-3 border-t border-zinc-900/60 flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-zinc-500 font-sans">
              <span>Fila: <strong className="text-white">{totalHoje} hoje</strong></span>
              <span>Concluídos: <strong className="text-emerald-450">{concluidoHoje}</strong></span>
              <span>Restam: <strong className="text-[var(--gold)]">{restanteHoje}</strong></span>
            </div>
          </div>

          {/* Collapsible Earnings Section */}
          <div className="rounded-[28px] bg-zinc-950/75 border border-zinc-900 backdrop-blur-xl shadow-2xl overflow-hidden font-sans">
            <button
              onClick={() => setShowFinance(!showFinance)}
              className="w-full px-5 py-4 flex items-center justify-between text-zinc-400 hover:text-white transition-colors cursor-pointer bg-transparent border-none font-sans"
            >
              <div className="flex items-center gap-2 font-sans">
                <DollarSign size={14} style={{ color: 'var(--gold)' }} />
                <span className="text-[10px] font-black uppercase tracking-widest font-sans">Meu Faturamento</span>
              </div>
              {showFinance ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
            
            <AnimatePresence>
              {showFinance && stats && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="px-5 pb-5 space-y-3.5 border-t border-zinc-900/60 pt-3"
                >
                  <div className="flex items-center justify-between text-[11px] font-sans">
                    <span className="text-zinc-550 font-black uppercase tracking-wider">Serviços ({stats.serviceCommissionPercent}%)</span>
                    <span className="text-white font-black">R$ {stats.serviceEarnings.toFixed(2)}</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-sans">
                    <span className="text-zinc-550 font-black uppercase tracking-wider">Produtos ({stats.productCommissionPercent}%)</span>
                    <span className="text-white font-black">R$ {stats.commissionEarned.toFixed(2)}</span>
                  </div>
                  <div className="pt-2 border-t border-zinc-900 flex items-center justify-between text-xs font-sans">
                    <span className="text-zinc-400 font-black uppercase tracking-widest text-[10px]">Faturamento Total</span>
                    <span className="text-[var(--gold)] font-black">R$ {(stats.serviceEarnings + stats.commissionEarned).toFixed(2)}</span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Action: Logout Button */}
          <button
            onClick={() => logout()}
            className="w-full py-3.5 rounded-2xl text-[10px] font-black uppercase tracking-widest text-zinc-550 hover:text-white bg-zinc-950/70 border border-zinc-900/80 hover:border-zinc-800 transition-colors cursor-pointer"
          >
            Encerrar Turno (Sair)
          </button>
        </div>

        {/* CENTER COLUMN (Main operational viewport) */}
        <div className="lg:col-span-8 space-y-5">
          {/* Main Action Header */}
          <div className="flex items-center justify-between gap-4.5 flex-wrap">
            <h2 className="text-xs font-black uppercase tracking-widest text-white flex items-center gap-2">
              <Calendar size={14} style={{ color: 'var(--gold)' }} />
              <span>Agenda de Trabalho</span>
            </h2>
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setWalkInOpen(true)}
              className="flex items-center gap-1.5 text-[9.5px] font-black uppercase tracking-widest px-4.5 py-3 rounded-xl transition-all cursor-pointer text-black shadow-md hover:shadow-[var(--gold)]/10 border-none font-sans"
              style={{
                background: 'linear-gradient(135deg, var(--gold), var(--gold-deep))',
              }}
            >
              <UserPlus size={13} className="stroke-[3]" />
              <span>Novo Atendimento</span>
            </motion.button>
          </div>

          {agendaError && (
            <div className="rounded-2xl p-4.5 flex items-center gap-2.5 bg-red-500/10 border border-red-500/20 shadow-lg">
              <AlertTriangle size={16} className="text-red-400 flex-shrink-0" />
              <p className="text-xs text-red-400 font-bold">Fila de atendimento offline. <button onClick={() => refetchAgenda()} className="underline font-black cursor-pointer bg-transparent border-none">Sincronizar</button></p>
            </div>
          )}

          {agendaLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map(i => <div key={i} className="h-24 rounded-[28px] animate-pulse bg-zinc-950/60 border border-zinc-900" />)}
            </div>
          ) : !destaque ? (
            <div className="rounded-[28px] p-8 text-center flex flex-col items-center justify-center gap-2 bg-zinc-950/40 border border-zinc-900/80">
              <CalendarX2 size={24} className="text-zinc-700" />
              <p className="text-xs text-zinc-550 font-bold font-sans">Sem atendimentos na fila para hoje.</p>
            </div>
          ) : (
            <div className="space-y-5">
              
              {/* INTELLIGENT HIGHLIGHT CARD (Em Atendimento ou Próximo Cliente) */}
              <div className="space-y-2">
                <p className="text-[9px] font-black uppercase tracking-[0.2em]" style={{ color: destaque.status === 'InProgress' ? '#10b981' : 'var(--gold)' }}>
                  {destaque.status === 'InProgress' ? 'Atendimento Ativo' : 'Próxima Ação'}
                </p>
                <div
                  className="rounded-[30px] bg-zinc-950/90 border-2 p-5 backdrop-blur-xl shadow-2xl relative overflow-hidden"
                  style={{
                    borderColor: destaque.status === 'InProgress' ? 'rgba(16, 185, 129, 0.4)' : 'rgba(77, 158, 255, 0.3)',
                    boxShadow: destaque.status === 'InProgress' ? '0 15px 35px -5px rgba(16, 185, 129, 0.1)' : '0 15px 35px -5px rgba(77, 158, 255, 0.08)'
                  }}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className="text-[10px] font-black text-white flex-shrink-0 bg-zinc-900 border border-zinc-850 px-2 py-1 rounded-lg text-center font-sans tracking-wide">
                          {timeLabel(destaque.scheduledAt)}
                        </span>
                        <StatusBadge status={destaque.status === 'Confirmed' && destaque.operationalStage ? destaque.operationalStage : destaque.status} />
                      </div>
                      <h3 className="text-base sm:text-lg font-black text-white uppercase tracking-wider">{destaque.clientName}</h3>
                      <p className="text-xs text-zinc-500 font-medium font-sans mt-0.5">
                        {destaque.serviceName}
                        {destaque.status === 'Confirmed' && destaque.operationalStage === 'Waiting' ? ` · esperando há ${getWaitingDuration(destaque)}` : ''}
                        {destaque.status === 'InProgress' && destaque.startedAt ? ` · ${agoLabel(destaque.startedAt)} em cadeira` : ''}
                      </p>
                    </div>
                    <div className="flex-shrink-0">
                      {renderActions(destaque)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Fila Restante */}
              {emAtendimento.length > 0 && (
                <AppointmentSection title="Outros em Cadeira" count={emAtendimento.length} color="#10b981">
                  <div className="space-y-3">{emAtendimento.map(rowFor)}</div>
                </AppointmentSection>
              )}

              {chamados.length > 0 && (
                <AppointmentSection title="Chamados para a Cadeira" count={chamados.length} color="#f59e0b">
                  <div className="space-y-3">{chamados.map(rowFor)}</div>
                </AppointmentSection>
              )}

              {aguardando.length > 0 && (
                <AppointmentSection title="Aguardando na Recepção" count={aguardando.length} color="#f59e0b">
                  <div className="space-y-3">{aguardando.map(rowFor)}</div>
                </AppointmentSection>
              )}

              {proximos.length > 0 && (
                <AppointmentSection title="Horários Seguintes" count={proximos.length} color="#4D9EFF">
                  <div className="space-y-3">{proximos.map(rowFor)}</div>
                </AppointmentSection>
              )}
            </div>
          )}

          {/* Histórico Finalizados */}
          {finalizados.length > 0 && (
            <div className="mt-6.5 pt-5 border-t border-zinc-900/80">
              <AppointmentSection title="Concluídos Hoje" count={finalizados.length} color="#8b5cf6">
                <div className="space-y-3">
                  {finalizados.map(a => (
                    <AppointmentRow
                      key={a.id}
                      time={timeLabel(a.scheduledAt)}
                      title={a.clientName || 'Cliente'}
                      subtitle={a.serviceName}
                      status={<AppointmentStatusBadge status={a.status} />}
                      dimmed={true}
                    />
                  ))}
                </div>
              </AppointmentSection>
            </div>
          )}

          {/* Collapsible Portfolio/Gallery Section */}
          <div className="rounded-[32px] bg-zinc-950/75 border border-zinc-900 backdrop-blur-xl shadow-2xl overflow-hidden font-sans">
            <button
              onClick={() => setShowPortfolio(!showPortfolio)}
              className="w-full px-6 py-4.5 flex items-center justify-between text-zinc-400 hover:text-white transition-colors cursor-pointer bg-transparent border-none font-sans"
            >
              <div className="flex items-center gap-2 font-sans">
                <Camera size={14} style={{ color: 'var(--gold)' }} />
                <span className="text-[10px] font-black uppercase tracking-widest font-sans">Portfólio & Meu Trabalho ({photos?.length || 0})</span>
              </div>
              {showPortfolio ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
            
            <AnimatePresence>
              {showPortfolio && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="px-6 pb-6 border-t border-zinc-900/60 pt-4.5 space-y-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-[10px] text-zinc-550 font-medium">Suas fotos recentes publicadas no perfil do cliente.</p>
                    <button
                      onClick={() => fileRef.current?.click()}
                      disabled={uploadMutation.isPending}
                      className="flex items-center gap-1.5 text-[9.5px] font-black uppercase tracking-widest px-4 py-2.5 rounded-xl transition-all disabled:opacity-50 cursor-pointer bg-zinc-900 border border-zinc-850 hover:border-zinc-750 text-zinc-300 hover:text-white shadow-md font-sans"
                    >
                      {uploadMutation.isPending ? <Loader2 size={12} className="animate-spin" /> : <ImagePlus size={13} style={{ color: 'var(--gold)' }} />}
                      <span>Subir Imagem</span>
                    </button>
                    <input
                      ref={fileRef} type="file" accept="image/*" className="hidden"
                      onChange={e => { const f = e.target.files?.[0]; if (f) uploadMutation.mutate(f); }}
                    />
                  </div>

                  {!photos?.length ? (
                    <div className="rounded-[22px] p-6 text-center bg-zinc-950/40 border border-zinc-900/80">
                      <p className="text-xs text-zinc-650 font-bold font-sans">Nenhuma foto adicionada ainda.</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                      {photos.map(photo => (
                        <div key={photo.id} className="relative aspect-square rounded-2xl overflow-hidden group border border-zinc-900/80 shadow-md">
                          <img src={photo.url} alt="" className="w-full h-full object-cover" />
                          <button
                            onClick={() => { if (confirm('Remover essa foto?')) deletePhotoMutation.mutate(photo.id); }}
                            className="absolute top-2 right-2 w-7 h-7 bg-red-650 hover:bg-red-600 text-white rounded-full items-center justify-center opacity-0 group-hover:opacity-100 transition-all shadow-xl border-none cursor-pointer"
                          >
                            <X size={12} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

      </div>

      {walkInOpen && (
        <WalkInModal
          context="Professional"
          barberProfileId={me.barberProfileId}
          onClose={() => setWalkInOpen(false)}
          onCreated={(appt, whenMode) => {
            setWalkInOpen(false);
            invalidateAgenda();
            if (whenMode === 'now') navigate(`/atendimento/${appt.id}`);
          }}
        />
      )}
    </div>
  );
}

// Local StatusBadge Component mirroring the consistent styling
function StatusBadge({ status, className = '' }: { status: string; className?: string }) {
  const STATUS_STYLES: Record<string, { bg: string; text: string; border: string }> = {
    Pending:          { bg: 'rgba(77,158,255,0.08)',  text: '#4D9EFF', border: 'rgba(77,158,255,0.15)' },
    Confirmed:        { bg: 'rgba(77,158,255,0.08)',  text: '#4D9EFF', border: 'rgba(77,158,255,0.15)' },
    InProgress:       { bg: 'rgba(16,185,129,0.08)',   text: '#10b981', border: 'rgba(16,185,129,0.2)' },
    Completed:        { bg: 'rgba(55,138,221,0.08)',  text: '#378ADD', border: 'rgba(55,138,221,0.15)' },
    Cancelled:        { bg: 'rgba(239,68,68,0.08)',   text: '#ef4444', border: 'rgba(239,68,68,0.15)' },
    NoShow:           { bg: 'rgba(255,255,255,0.04)', text: '#a1a1aa', border: 'rgba(255,255,255,0.08)' },
    AwaitingArrival:  { bg: 'rgba(255,255,255,0.04)', text: '#a1a1aa', border: 'rgba(255,255,255,0.08)' },
    Waiting:          { bg: 'rgba(245,158,11,0.08)',   text: '#f59e0b', border: 'rgba(245,158,11,0.2)' },
    Called:           { bg: 'rgba(245,158,11,0.12)',  text: '#f59e0b', border: 'rgba(245,158,11,0.25)' },
  };

  const STATUS_LABEL: Record<string, string> = {
    Pending: 'Pendente', Confirmed: 'Confirmado', InProgress: 'Na Cadeira',
    Completed: 'Concluído', Cancelled: 'Cancelado', NoShow: 'Faltou',
    AwaitingArrival: 'Aguardando', Waiting: 'Na Fila', Called: 'Chamado',
  };

  const style = STATUS_STYLES[status] ?? { bg: 'rgba(255,255,255,0.04)', text: '#a1a1aa', border: 'rgba(255,255,255,0.08)' };
  return (
    <span
      className={`inline-flex items-center text-[9px] font-black uppercase tracking-wider px-2.5 py-1 rounded-lg border ${className} font-sans`}
      style={{ background: style.bg, color: style.text, borderColor: style.border }}
    >
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}
