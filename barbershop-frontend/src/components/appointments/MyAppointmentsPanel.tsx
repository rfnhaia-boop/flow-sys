import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { appointmentsApi, reviewsApi } from '../../api/services';
import { format, addDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { X, Calendar, Scissors, Star, CreditCard, CheckCircle, RefreshCw, History, AlertCircle } from 'lucide-react';
import { GlassButton } from '../ui/glass-button';
import { StarRating } from '../ui/StarRating';
import { PaymentPanel } from './PaymentPanel';
import toast from 'react-hot-toast';
import type { Appointment } from '../../types';

type TabView = 'active' | 'history';

const statusLabel: Record<string, string> = {
  Pending: 'Pendente', 
  Confirmed: 'Confirmado', 
  InProgress: 'Em andamento',
  Completed: 'Concluído', 
  Cancelled: 'Cancelado', 
  NoShow: 'Não compareceu',
};

const statusClasses: Record<string, React.ReactNode> = {
  Pending: (
    <span className="flex items-center gap-1.5 text-[9px] px-2.5 py-1 rounded-full font-black uppercase tracking-widest bg-amber-500/10 text-amber-400 border border-amber-500/20">
      <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
      Pendente
    </span>
  ),
  Confirmed: (
    <span className="flex items-center gap-1.5 text-[9px] px-2.5 py-1 rounded-full font-black uppercase tracking-widest bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
      <span className="w-1.5 h-1.5 rounded-full bg-emerald-450 animate-pulse" />
      Confirmado
    </span>
  ),
  InProgress: (
    <span className="flex items-center gap-1.5 text-[9px] px-2.5 py-1 rounded-full font-black uppercase tracking-widest bg-blue-500/10 text-blue-400 border border-blue-500/20">
      <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
      Em andamento
    </span>
  ),
  Completed: (
    <span className="flex items-center gap-1.5 text-[9px] px-2.5 py-1 rounded-full font-black uppercase tracking-widest bg-zinc-900 text-zinc-450 border border-zinc-800">
      Concluído
    </span>
  ),
  Cancelled: (
    <span className="flex items-center gap-1.5 text-[9px] px-2.5 py-1 rounded-full font-black uppercase tracking-widest bg-rose-500/10 text-rose-450 border border-rose-500/20">
      Cancelado
    </span>
  ),
  NoShow: (
    <span className="flex items-center gap-1.5 text-[9px] px-2.5 py-1 rounded-full font-black uppercase tracking-widest bg-zinc-950 text-zinc-600 border border-zinc-900">
      Não compareceu
    </span>
  ),
};

function getPriorityAppointment(appointments: Appointment[]) {
  return [...appointments].sort((a, b) => {
    const priority = (appointment: Appointment) => appointment.status === 'InProgress' ? 0 : appointment.operationalStage === 'Called' ? 1 : appointment.operationalStage === 'Waiting' ? 2 : appointment.operationalStage === 'AwaitingArrival' ? 3 : 4;
    return priority(a) - priority(b) || new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime();
  })[0];
}

function getJourneyCopy(appointment: Appointment) {
  if (appointment.status === 'InProgress') return { label: 'Em atendimento', message: 'Seu atendimento já começou.', step: 3 };
  if (appointment.operationalStage === 'Called') return { label: 'Você foi chamado', message: 'Seu profissional já está pronto para receber você.', step: 2 };
  if (appointment.operationalStage === 'Waiting') return { label: 'Você está aguardando', message: 'A barbearia registrou a sua chegada.', step: 1 };
  if (appointment.status === 'Confirmed') return { label: 'Horário confirmado', message: 'Seu próximo cuidado está reservado.', step: 0 };
  return { label: 'Aguardando confirmação', message: 'A barbearia ainda precisa confirmar este horário.', step: -1 };
}

interface MyAppointmentsPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export function MyAppointmentsPanel({ isOpen, onClose }: MyAppointmentsPanelProps) {
  const qc = useQueryClient();
  const [tab, setTab] = useState<TabView>('active');
  const [payingAppointment, setPayingAppointment] = useState<Appointment | null>(null);
  const [reviewModal, setReviewModal] = useState<Appointment | null>(null);
  const [reviewData, setReviewData] = useState({ rating: 5, comment: '' });
  const [rescheduleModal, setRescheduleModal] = useState<Appointment | null>(null);
  const [newDate, setNewDate] = useState('');
  const [newTime, setNewTime] = useState('');

  const { data: appointments, isLoading, isError, refetch } = useQuery({
    queryKey: ['my-appointments'],
    queryFn: appointmentsApi.getMine,
    enabled: isOpen,
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => appointmentsApi.cancel(id),
    onSuccess: () => { 
      toast.success('Agendamento cancelado.'); 
      qc.invalidateQueries({ queryKey: ['my-appointments'] }); 
    },
  });

  const rescheduleMutation = useMutation({
    mutationFn: ({ id, dt }: { id: string; dt: string }) => appointmentsApi.reschedule(id, dt),
    onSuccess: () => {
      toast.success('Reagendamento solicitado!');
      setRescheduleModal(null);
      qc.invalidateQueries({ queryKey: ['my-appointments'] });
    },
    onError: () => toast.error('Horário indisponível. Tente outro.'),
  });

  const reviewMutation = useMutation({
    mutationFn: () => reviewsApi.create(reviewModal!.id, reviewData),
    onSuccess: () => { 
      toast.success('Avaliação enviada! Obrigado.'); 
      setReviewModal(null); 
      qc.invalidateQueries({ queryKey: ['my-appointments'] }); 
    },
  });

  const active = appointments?.filter((a: Appointment) => !['Completed', 'Cancelled', 'NoShow'].includes(a.status)) ?? [];
  const history = appointments?.filter((a: Appointment) => ['Completed', 'Cancelled', 'NoShow'].includes(a.status)) ?? [];
  const shown = tab === 'active' ? active : history;
  const priorityAppointment = getPriorityAppointment(active);
  const journey = priorityAppointment ? getJourneyCopy(priorityAppointment) : null;

  const handleReschedule = () => {
    if (!rescheduleModal || !newDate || !newTime) return;
    const dt = new Date(`${newDate}T${newTime}:00`).toISOString();
    rescheduleMutation.mutate({ id: rescheduleModal.id, dt });
  };

  const minDate = format(addDays(new Date(), 1), 'yyyy-MM-dd');

  const handleClose = () => {
    setPayingAppointment(null);
    setRescheduleModal(null);
    setReviewModal(null);
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div 
          initial={{ opacity: 0 }} 
          animate={{ opacity: 1 }} 
          exit={{ opacity: 0 }} 
          className="fixed inset-0 z-[140] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/90 backdrop-blur-xl"
          onClick={handleClose}
        >
          <motion.div
            initial={{ y: '100%', opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 26, stiffness: 220 }}
            onClick={e => e.stopPropagation()}
            className="w-full sm:max-w-md h-[92vh] sm:h-[82vh] flex flex-col relative overflow-hidden sm:rounded-[32px] rounded-t-[32px] border border-zinc-900"
            style={{
              background: 'linear-gradient(168deg, #090909 0%, #030303 100%)',
              boxShadow: '0 25px 70px -10px rgba(0, 0, 0, 0.95), 0 0 50px rgba(201, 163, 90, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.05)',
            }}
          >
            {/* Luz de Fundo Decorativa */}
            <div className="absolute top-0 right-0 w-36 h-36 rounded-full pointer-events-none filter blur-[50px] bg-[#c9a35a]/8" />
            <div className="absolute bottom-0 left-0 w-28 h-28 rounded-full pointer-events-none filter blur-[40px] bg-[#c9a35a]/2" />

            {payingAppointment ? (
              <PaymentPanel
                appointmentData={{
                  appointmentId: payingAppointment.id,
                  barberId: payingAppointment.barberProfileId,
                  shopName: payingAppointment.shopName,
                  serviceName: payingAppointment.serviceName,
                  servicePrice: payingAppointment.servicePrice,
                }}
                onBack={() => setPayingAppointment(null)}
                onSuccess={() => { setPayingAppointment(null); qc.invalidateQueries({ queryKey: ['my-appointments'] }); }}
              />
            ) : (
              <>
                {/* Header */}
                <div className="flex items-center justify-between px-6 pt-6 pb-2 relative z-10">
                  <div>
                    <span className="text-[8px] font-black uppercase tracking-[0.3em] text-[#c9a35a] font-sans">Histórico de Visitas</span>
                    <h2 className="text-base font-black text-white uppercase tracking-widest mt-1 font-display" style={{ fontFamily: 'var(--font-display), Outfit, sans-serif' }}>
                      Meus Agendamentos
                    </h2>
                  </div>
                  <button onClick={handleClose} className="w-8 h-8 flex items-center justify-center rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white transition-colors">
                    <X size={14} />
                  </button>
                </div>

                {/* Tabs Animadas (Framer Motion sliding capsule) */}
                {!isLoading && !isError && priorityAppointment && journey && (
                  <div className="mx-6 mt-4 rounded-2xl border border-[#c9a35a]/25 bg-gradient-to-br from-[#1a160d] via-[#100f0b] to-zinc-950 p-4 relative overflow-hidden">
                    <div className="absolute -right-8 -top-10 h-28 w-28 rounded-full bg-[#c9a35a]/10 blur-3xl pointer-events-none" />
                    <div className="relative flex items-start justify-between gap-3">
                      <div>
                        <span className="text-[8px] font-black uppercase tracking-[0.22em] text-[#c9a35a]">Acompanhe seu horário</span>
                        <h3 className="mt-1 text-sm font-black uppercase tracking-wide text-white font-display" style={{ fontFamily: 'var(--font-display), Outfit, sans-serif' }}>{journey.label}</h3>
                        <p className="mt-1 text-[10px] leading-relaxed text-zinc-400 font-sans">{journey.message}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-[8px] font-black uppercase tracking-widest text-zinc-600">Próximo</p>
                        <p className="mt-1 text-[11px] font-black text-[#e5c17d]">{format(new Date(priorityAppointment.scheduledAt), "dd MMM · HH:mm", { locale: ptBR })}</p>
                      </div>
                    </div>
                    <div className="relative mt-4 grid grid-cols-4 gap-1">
                      {['Confirmado', 'Chegada', 'Chamado', 'Atendimento'].map((step, index) => (
                        <div key={step} className="min-w-0">
                          <div className={`h-1 rounded-full ${index <= journey.step ? 'bg-[#c9a35a]' : 'bg-zinc-800'}`} />
                          <p className={`mt-1.5 truncate text-[7px] font-black uppercase tracking-wide ${index <= journey.step ? 'text-zinc-300' : 'text-zinc-650'}`}>{step}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Tabs Animadas (Framer Motion sliding capsule) */}
                <div className="flex gap-2 px-6 pt-3 pb-3 relative z-10 border-b border-zinc-900/60">
                  {['active', 'history'].map((t) => {
                    const isActive = tab === t;
                    return (
                      <button
                        key={t}
                        onClick={() => setTab(t as TabView)}
                        className={`relative flex items-center gap-1.5 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all z-10 border-none bg-transparent cursor-pointer ${isActive ? 'text-[#c9a35a]' : 'text-zinc-550 hover:text-zinc-350'}`}
                        style={{ fontFamily: 'var(--font-display), Outfit, sans-serif' }}
                      >
                        {isActive && (
                          <motion.div
                            layoutId="activeTabIndicator"
                            className="absolute inset-0 bg-[#c9a35a]/10 border border-[#c9a35a]/25 rounded-xl -z-10 shadow-[0_4px_12px_rgba(201,163,90,0.08)]"
                            transition={{ type: 'spring', damping: 20, stiffness: 220 }}
                          />
                        )}
                        {t === 'active' ? <Calendar size={11} /> : <History size={11} />}
                        {t === 'active' ? 'Ativos' : 'Histórico'}
                        {t === 'active' && active.length > 0 && (
                          <span className="bg-[#c9a35a]/20 text-[#c9a35a] text-[9px] px-2 py-0.5 rounded-full font-black shrink-0 ml-1">
                            {active.length}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Content Area */}
                <div className="flex-1 overflow-y-auto px-6 pb-6 pt-4 relative z-10" style={{ scrollbarWidth: 'none' }}>
                  {isLoading && (
                    <div className="space-y-3">
                      {Array.from({ length: 3 }).map((_, i) => (
                        <div key={i} className="rounded-2xl h-28 animate-pulse bg-zinc-900/60 border border-zinc-900" />
                      ))}
                    </div>
                  )}

                  {!isLoading && isError && (
                    <div className="text-center py-16 flex flex-col items-center">
                      <AlertCircle className="text-rose-500 mb-3" size={24} />
                      <p className="text-xs text-zinc-455 mb-4 font-sans">Não foi possível carregar os agendamentos.</p>
                      <button 
                        onClick={() => refetch()} 
                        className="text-[9px] font-black uppercase tracking-widest px-5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white transition-colors"
                      >
                        Tentar novamente
                      </button>
                    </div>
                  )}

                  {!isLoading && !isError && shown.length === 0 && (
                    <div className="text-center py-16 flex flex-col items-center">
                      <Calendar className="w-8 h-8 mx-auto mb-3 text-zinc-850" />
                      <p className="text-xs font-black uppercase tracking-wider text-zinc-550" style={{ fontFamily: 'var(--font-display), Outfit, sans-serif' }}>
                        {tab === 'active' ? 'Nenhum agendamento ativo' : 'Histórico de visitas vazio'}
                      </p>
                    </div>
                  )}

                  <div className="space-y-4">
                    {shown.map((appt: Appointment) => (
                      <div 
                        key={appt.id} 
                        className="rounded-2xl p-4 transition-all duration-300 bg-zinc-950/60 border border-zinc-900 hover:border-zinc-850"
                      >
                        <div className="flex items-start justify-between gap-3 mb-2 flex-wrap">
                          <div>
                            <h3 className="font-black text-white text-xs uppercase tracking-wider font-display" style={{ fontFamily: 'var(--font-display), Outfit, sans-serif' }}>
                              {appt.shopName}
                            </h3>
                            <p className="text-[10px] text-zinc-500 mt-0.5 font-sans">Profissional: {appt.barberName}</p>
                          </div>
                          
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {appt.isPaid && (
                              <span className="flex items-center gap-0.5 text-[9px] px-2 py-0.5 rounded-full font-black uppercase tracking-widest bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                <CheckCircle size={8} /> Pago
                              </span>
                            )}
                            {statusClasses[appt.status] ?? (
                              <span className="text-[9px] px-2 py-0.5 rounded-full font-black uppercase tracking-widest bg-zinc-850 text-zinc-300">
                                {statusLabel[appt.status] ?? appt.status}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Detalhes de Data/Hora/Serviço */}
                        <div className="grid grid-cols-2 gap-3 py-3 border-y border-zinc-900/60 my-3 text-[10px] text-zinc-400 font-sans">
                          <div className="space-y-1">
                            <span className="text-[8px] font-black uppercase tracking-widest text-zinc-600 block">Data & Horário</span>
                            <p className="font-extrabold text-zinc-200 flex items-center gap-1.5">
                              <Calendar size={11} className="text-zinc-550" />
                              {format(new Date(appt.scheduledAt), "dd 'de' MMM", { locale: ptBR })} às {format(new Date(appt.scheduledAt), 'HH:mm')}
                            </p>
                          </div>
                          <div className="space-y-1">
                            <span className="text-[8px] font-black uppercase tracking-widest text-zinc-600 block">Serviço & Valor</span>
                            <p className="font-extrabold text-zinc-200 flex items-center gap-1.5">
                              <Scissors size={11} className="text-zinc-550" />
                              <span className="truncate max-w-[80px]">{appt.serviceName}</span>
                              <span className="text-[#c9a35a] font-black shrink-0">R$ {appt.servicePrice.toFixed(0)}</span>
                            </p>
                          </div>
                        </div>

                        {appt.status === 'Pending' && (
                          <div className="flex items-start gap-2 text-[10px] text-amber-500/90 leading-relaxed p-3 rounded-xl bg-amber-500/[0.03] border border-amber-500/10 mb-3.5 font-sans">
                            <AlertCircle size={12} className="shrink-0 mt-0.5" />
                            <span>Aguardando confirmação da barbearia — o pagamento será liberado após aceitação.</span>
                          </div>
                        )}

                        {/* Ações interativas */}
                        <div className="flex gap-2 flex-wrap">
                          {appt.status === 'Confirmed' && !appt.isPaid && (
                            <button 
                              onClick={() => setPayingAppointment(appt)} 
                              className="flex-1 flex items-center justify-center gap-1.5 text-[9px] font-black uppercase tracking-widest px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-black hover:scale-[1.03] active:scale-[0.97] transition-all font-sans shadow-[0_4px_15px_rgba(16,185,129,0.25)] border-none cursor-pointer"
                            >
                              <CreditCard size={11} /> Pagar Agora
                            </button>
                          )}
                          {(appt.status === 'Pending' || appt.status === 'Confirmed') && (
                            <>
                              <button 
                                onClick={() => { setRescheduleModal(appt); setNewDate(''); setNewTime(''); }} 
                                className="flex-1 flex items-center justify-center gap-1.5 text-[9px] font-black uppercase tracking-widest px-4 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:bg-zinc-800 hover:text-white hover:border-[#c9a35a]/40 hover:scale-[1.02] active:scale-[0.98] transition-all font-sans shadow-md cursor-pointer"
                              >
                                <RefreshCw size={11} /> Reagendar
                              </button>
                              <button 
                                onClick={() => cancelMutation.mutate(appt.id)} 
                                disabled={cancelMutation.isPending} 
                                className="flex-1 flex items-center justify-center gap-1.5 text-[9px] font-black uppercase tracking-widest px-4 py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500 border border-rose-500/20 hover:border-transparent text-rose-450 hover:text-black hover:scale-[1.02] active:scale-[0.98] transition-all font-sans hover:shadow-[0_4px_15px_rgba(244,63,94,0.25)] disabled:opacity-50 cursor-pointer"
                              >
                                <X size={11} /> Cancelar
                              </button>
                            </>
                          )}
                          {appt.status === 'Completed' && !appt.hasReview && (
                            <button 
                              onClick={() => { setReviewData({ rating: 5, comment: '' }); setReviewModal(appt); }} 
                              className="flex-1 flex items-center justify-center gap-1.5 text-[9px] font-black uppercase tracking-widest px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#c9a35a] to-[#e5c17d] text-black hover:scale-[1.03] active:scale-[0.97] transition-all font-sans shadow-[0_4px_15px_rgba(201,163,90,0.25)] border-none cursor-pointer"
                            >
                              <Star size={11} fill="currentColor" /> Avaliar
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* Modal Reagendamento */}
            <AnimatePresence>
              {rescheduleModal && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-black/95 backdrop-blur-md z-20 flex items-center justify-center p-5">
                  <div className="w-full max-w-xs rounded-2xl p-5 border border-zinc-800" style={{ background: 'linear-gradient(168deg, #101010 0%, #060606 100%)' }}>
                    <h3 className="text-xs font-black text-white uppercase tracking-wider mb-1 font-display" style={{ fontFamily: 'var(--font-display), Outfit, sans-serif' }}>Reagendar</h3>
                    <p className="text-[10px] text-zinc-500 mb-4 font-sans">{rescheduleModal.shopName} · {rescheduleModal.serviceName}</p>
                    <div className="space-y-3 mb-5">
                      <input type="date" min={minDate} value={newDate} onChange={e => setNewDate(e.target.value)} className="w-full bg-zinc-950 border border-zinc-800 focus:border-[#c9a35a] rounded-xl px-3 py-2.5 text-xs text-white outline-none transition-colors font-sans" />
                      <input type="time" value={newTime} onChange={e => setNewTime(e.target.value)} className="w-full bg-zinc-950 border border-zinc-800 focus:border-[#c9a35a] rounded-xl px-3 py-2.5 text-xs text-white outline-none transition-colors font-sans" />
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => setRescheduleModal(null)} className="flex-1 text-[9px] font-black uppercase tracking-widest py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white transition-colors cursor-pointer font-sans">Cancelar</button>
                      <GlassButton onClick={handleReschedule} disabled={!newDate || !newTime} size="sm" className="flex-1" contentClassName="flex items-center justify-center font-black uppercase tracking-widest w-full text-[9px] py-2.5 font-sans">
                        Confirmar
                      </GlassButton>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Modal Avaliação */}
            <AnimatePresence>
              {reviewModal && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-black/95 backdrop-blur-md z-20 flex items-center justify-center p-5">
                  <div className="w-full max-w-xs rounded-2xl p-5 border border-zinc-800" style={{ background: 'linear-gradient(168deg, #101010 0%, #060606 100%)' }}>
                    <h3 className="text-xs font-black text-white uppercase tracking-wider mb-1 font-display" style={{ fontFamily: 'var(--font-display), Outfit, sans-serif' }}>Avaliar atendimento</h3>
                    <p className="text-[10px] text-zinc-550 mb-4 font-sans">{reviewModal.shopName} · {reviewModal.serviceName}</p>
                    <div className="flex justify-center mb-4 bg-zinc-950/80 p-3 rounded-xl border border-zinc-900">
                      <StarRating rating={reviewData.rating} size={26} interactive onChange={r => setReviewData(d => ({ ...d, rating: r }))} />
                    </div>
                    <textarea
                      value={reviewData.comment}
                      onChange={e => setReviewData(d => ({ ...d, comment: e.target.value }))}
                      placeholder="Deixe um comentário (opcional)..."
                      rows={3}
                      className="w-full bg-zinc-950 border border-zinc-800 focus:border-[#c9a35a] rounded-xl px-3 py-2.5 text-xs text-white placeholder:text-zinc-650 outline-none resize-none mb-4 transition-colors font-sans"
                    />
                    <div className="flex gap-2">
                      <button onClick={() => setReviewModal(null)} className="flex-1 text-[9px] font-black uppercase tracking-widest py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white transition-colors cursor-pointer font-sans">Cancelar</button>
                      <GlassButton onClick={() => reviewMutation.mutate()} size="sm" className="flex-1" contentClassName="flex items-center justify-center font-black uppercase tracking-widest w-full text-[9px] py-2.5 font-sans">
                        Enviar
                      </GlassButton>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
