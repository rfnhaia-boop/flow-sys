import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { appointmentsApi, upsellsApi, professionalsApi } from '../../api/services';
import type { UpsellItem, ProfessionalItem } from '../../api/services';
import { api } from '../../api/client';
import { GlassButton } from '../../components/ui/glass-button';
import { format, addDays, startOfWeek, addWeeks, subWeeks, isSameDay } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, CheckCircle, XCircle, Calendar, Clock, MessageCircle, X, User, Scissors, PartyPopper, Gift, TrendingUp, Users, Activity, Loader2, Package, Plus, UserPlus, UserCog } from 'lucide-react';
import toast from 'react-hot-toast';
import type { Appointment } from '../../types';
import { OperationStatusBanner } from '../../components/controle/lifecycle/OperationStatusBanner';

const STATUS_STYLES: Record<string, { bg: string; text: string; border: string; barColor: string }> = {
  Pending:    { bg: 'rgba(77,158,255,0.08)',  text: 'var(--gold)',       border: 'rgba(77,158,255,0.15)', barColor: 'var(--gold)' },
  Confirmed:  { bg: 'rgba(77,158,255,0.08)',  text: '#4D9EFF',          border: 'rgba(77,158,255,0.15)', barColor: '#4D9EFF' },
  Completed:  { bg: 'rgba(55,138,221,0.08)',  text: '#378ADD',          border: 'rgba(55,138,221,0.15)', barColor: '#378ADD' },
  Cancelled:  { bg: 'rgba(239,68,68,0.06)',   text: '#ef4444',          border: 'rgba(239,68,68,0.12)',  barColor: '#ef4444' },
  InProgress: { bg: 'rgba(77,158,255,0.08)', text: '#4D9EFF',          border: 'rgba(77,158,255,0.15)',barColor: '#4D9EFF' },
  NoShow:     { bg: 'rgba(255,255,255,0.03)', text: 'var(--text-faint)',border: 'rgba(255,255,255,0.06)',barColor: 'var(--text-faint)' },
};
const STATUS_LABEL: Record<string, string> = {
  Pending: 'Aguardando', Confirmed: 'Confirmado', Completed: 'Concluído',
  Cancelled: 'Cancelado', InProgress: 'Realizando', NoShow: 'Faltou',
};

const cssVars = { '--accent-rgb': '77,158,255' } as React.CSSProperties;
const WEEKDAY_LABELS = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM'];

function formatDuration(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function totalPrice(appt: Appointment) {
  return (appt.servicePrice || 0) + (appt.upsellsTotal || 0);
}

function openWhatsApp(appt: Appointment) {
  if (!appt.clientPhone) return;
  const msg = `Olá ${appt.clientName}! Confirmamos seu agendamento para ${format(new Date(appt.scheduledAt), "dd/MM/yyyy 'às' HH:mm")} - ${appt.serviceName}. Até breve!`;
  window.open(`https://wa.me/55${appt.clientPhone.replace(/\D/g, '')}?text=${encodeURIComponent(msg)}`, '_blank');
}

function openOfferWhatsApp(appt: Appointment, offer: UpsellItem) {
  if (!appt.clientPhone) return;
  const msg = `Olá ${appt.clientName}! Separei uma oferta especial pra você: *${offer.name}* com ${offer.discountPercent.toFixed(0)}% OFF — de R$ ${offer.originalPrice.toFixed(2)} por *R$ ${offer.finalPrice.toFixed(2)}*. Bora aproveitar? Me chama aqui pra agendar!`;
  window.open(`https://wa.me/55${appt.clientPhone.replace(/\D/g, '')}?text=${encodeURIComponent(msg)}`, '_blank');
}

export function AgendaPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [selectedDay, setSelectedDay] = useState(new Date());
  const [statusFilter, setStatusFilter] = useState<'Pending' | 'Confirmed' | 'InProgress' | 'Completed'>('Confirmed');
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedApptId, setSelectedApptId] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const [completedCelebration, setCompletedCelebration] = useState<Appointment | null>(null);
  const [offerPickerApptId, setOfferPickerApptId] = useState<string | null>(null);
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [walkInMode, setWalkInMode] = useState<'now' | 'schedule'>('now');
  const [walkInServiceId, setWalkInServiceId] = useState('');
  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [walkInProfessionalId, setWalkInProfessionalId] = useState('');
  const [walkInDate, setWalkInDate] = useState('');
  const [walkInTime, setWalkInTime] = useState('');
  const [pdvTargetId, setPdvTargetId] = useState<string | null>(null);
  const [pdvSearch, setPdvSearch] = useState('');

  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const { data: myOffers, isLoading: offersLoading } = useQuery<UpsellItem[]>({
    queryKey: ['my-upsells'],
    queryFn: () => upsellsApi.getMine(),
    enabled: !!offerPickerApptId,
  });

  const { data: myProfile } = useQuery({
    queryKey: ['my-barber-profile'],
    queryFn: () => api.get('/barbers/me').then(r => r.data),
  });
  const myServices: { id: string; name: string; price: number; durationMinutes: number }[] = myProfile?.services || [];

  const { data: professionals } = useQuery<ProfessionalItem[]>({
    queryKey: ['my-professionals'],
    queryFn: () => professionalsApi.getMine(),
    enabled: walkInOpen,
  });

  const { data: walkInSlots, isFetching: loadingWalkInSlots } = useQuery({
    queryKey: ['walkin-slots', myProfile?.id, walkInServiceId, walkInDate, walkInProfessionalId],
    queryFn: () => appointmentsApi.getSlots(myProfile!.id, walkInServiceId, walkInDate, walkInProfessionalId || undefined),
    enabled: walkInOpen && walkInMode === 'schedule' && !!myProfile?.id && !!walkInServiceId && !!walkInDate,
  });
  const walkInAvailableSlots = (walkInSlots || []).filter(s => s.isAvailable);

  const { data: appts = [], isLoading } = useQuery<Appointment[]>({
    queryKey: ['barber-appts-agenda', format(selectedDay, 'yyyy-MM-dd')],
    queryFn: () => appointmentsApi.getBarber(format(selectedDay, 'yyyy-MM-dd')),
    refetchInterval: 20000,
  });

  const { data: storeProducts } = useQuery<{ id: string; name: string; price: number; stock: number; imageUrl?: string }[]>({
    queryKey: ['store-products', myProfile?.id],
    queryFn: () => api.get('/store/products', { params: { barberProfileId: myProfile!.id } }).then(r => r.data),
    enabled: (modalOpen || statusFilter === 'InProgress') && !!myProfile?.id,
  });

  // Tick do cronômetro — baseado em startedAt vindo do servidor (sobrevive a refresh)
  useEffect(() => {
    const hasInProgress = appts.some(a => a.status === 'InProgress');
    if (!hasInProgress) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [appts]);

  const selectedAppt = appts.find(a => a.id === selectedApptId) || null;
  const offerPickerAppt = appts.find(a => a.id === offerPickerApptId) || null;

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['barber-appts-agenda'] });
    qc.invalidateQueries({ queryKey: ['notifications'] });
  };

  const confirmMutation = useMutation({
    mutationFn: (id: string) => appointmentsApi.confirm(id),
    onSuccess: () => { toast.success('Confirmado! Cliente será notificado.'); invalidate(); },
    onError: () => toast.error('Erro ao confirmar.'),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => appointmentsApi.cancel(id, 'Cancelado pelo barbeiro'),
    onSuccess: () => { toast.success('Cancelado. Cliente será notificado.'); invalidate(); setModalOpen(false); },
    onError: () => toast.error('Erro ao cancelar.'),
  });

  const assignProfessionalMutation = useMutation({
    mutationFn: ({ id, professionalId }: { id: string; professionalId: string | null }) =>
      appointmentsApi.assignProfessional(id, professionalId),
    onSuccess: () => { toast.success('Profissional atualizado!'); invalidate(); },
    onError: () => toast.error('Erro ao atribuir profissional.'),
  });

  const startMutation = useMutation({
    mutationFn: (id: string) => appointmentsApi.start(id),
    onSuccess: () => { toast.success('Atendimento iniciado! Cronômetro ligado.'); setStatusFilter('InProgress'); invalidate(); },
    onError: () => toast.error('Erro ao iniciar atendimento.'),
  });

  const walkInMutation = useMutation({
    mutationFn: () => {
      if (walkInMode === 'schedule') {
        return appointmentsApi.createScheduledForClient({
          clientName: walkInName.trim(),
          clientPhone: walkInPhone.trim() || undefined,
          serviceId: walkInServiceId,
          scheduledAt: new Date(`${walkInDate}T${walkInTime}`).toISOString(),
          professionalId: walkInProfessionalId || undefined,
        });
      }
      return appointmentsApi.createWalkIn({
        clientName: walkInName.trim(),
        clientPhone: walkInPhone.trim() || undefined,
        serviceId: walkInServiceId,
        professionalId: walkInProfessionalId || undefined,
      });
    },
    onSuccess: () => {
      toast.success(walkInMode === 'schedule' ? 'Agendamento criado!' : 'Cliente adicionado à fila!');
      setWalkInOpen(false);
      setWalkInMode('now');
      setWalkInName('');
      setWalkInPhone('');
      setWalkInServiceId('');
      setWalkInProfessionalId('');
      setWalkInDate('');
      setWalkInTime('');
      setStatusFilter('Confirmed');
      invalidate();
    },
    onError: () => toast.error(walkInMode === 'schedule' ? 'Erro ao criar agendamento.' : 'Erro ao criar encaixe.'),
  });

  const completeMutation = useMutation({
    mutationFn: (id: string) => appointmentsApi.complete(id),
    onSuccess: (_data, id) => {
      const appt = appts.find(a => a.id === id);
      setModalOpen(false);
      if (appt) setCompletedCelebration(appt);
      invalidate();
    },
    onError: () => toast.error('Erro ao finalizar atendimento.'),
  });

  const sellProductMutation = useMutation({
    mutationFn: ({ apptId, productId }: { apptId: string; productId: string }) => appointmentsApi.sellProduct(apptId, productId),
    onSuccess: () => { invalidate(); qc.invalidateQueries({ queryKey: ['store-products'] }); },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Erro ao vender produto.'),
  });

  const removeSaleItemMutation = useMutation({
    mutationFn: ({ apptId, itemId }: { apptId: string; itemId: string }) => appointmentsApi.removeSaleItem(apptId, itemId),
    onSuccess: () => { invalidate(); qc.invalidateQueries({ queryKey: ['store-products'] }); },
    onError: () => toast.error('Erro ao remover item.'),
  });

  const filteredAppts = appts.filter(a => a.status === statusFilter);

  const openModal = (id: string) => { setSelectedApptId(id); setModalOpen(true); };

  // Métricas do dia (usadas na aba Finalizados)
  const dayMetrics = (['Pending', 'Confirmed', 'InProgress', 'Completed'] as const).map(status => ({
    status,
    label: STATUS_LABEL[status],
    count: appts.filter(a => a.status === status).length,
    color: STATUS_STYLES[status].barColor,
  }));
  const maxMetricCount = Math.max(1, ...dayMetrics.map(m => m.count));
  const completedAppts = appts
    .filter(a => a.status === 'Completed')
    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());
  const dayRevenue = completedAppts.reduce((sum, a) => sum + totalPrice(a), 0);
  const avgTicket = completedAppts.length ? dayRevenue / completedAppts.length : 0;
  const firstApptTime = completedAppts[0]?.scheduledAt;
  const lastApptTime = completedAppts[completedAppts.length - 1]?.scheduledAt;
  const maxApptPrice = Math.max(1, ...completedAppts.map(a => totalPrice(a)));

  const elapsedSeconds = (appt: Appointment) => {
    if (!appt.startedAt) return 0;
    return Math.max(0, Math.floor((now - new Date(appt.startedAt).getTime()) / 1000));
  };

  // PDV — se só tem 1 cliente em atendimento, ele é o alvo automaticamente.
  // Com 2+ simultâneos, o barbeiro escolhe pra quem está vendendo.
  const inProgressAppts = appts.filter(a => a.status === 'InProgress');
  const pdvTarget = inProgressAppts.length === 1 ? inProgressAppts[0] : inProgressAppts.find(a => a.id === pdvTargetId) || null;
  const pdvFilteredProducts = (storeProducts || []).filter(p =>
    p.stock > 0 && p.name.toLowerCase().includes(pdvSearch.toLowerCase())
  );

  return (
    <div className="min-h-screen">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">

        <OperationStatusBanner />

        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between mb-6 gap-3 flex-wrap"
        >
          <div>
            <h1 className="text-2xl font-bold" style={{ color: 'var(--text)', fontFamily: 'var(--font-display)' }}>
              Agenda
            </h1>
            <Link to="/profissionais" className="flex items-center gap-1.5 mt-1 text-xs transition-colors hover:opacity-80" style={{ color: 'var(--text-faint)' }}>
              <UserCog size={12} /> Gerenciar equipe
            </Link>
          </div>
          <GlassButton
            onClick={() => setWalkInOpen(true)}
            size="sm" className="btn-magnetic"
            style={{ background: '#4D9EFF', color: '#fff', border: 'none' } as any}
            contentClassName="flex items-center gap-2 font-black uppercase tracking-widest text-xs">
            <UserPlus size={14} /> Atendimento Avulso
          </GlassButton>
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
          {statusFilter === 'Completed' ? (
            <p className="text-xs font-medium mb-4" style={{ color: 'var(--text-faint)' }}>
              {format(selectedDay, "EEEE, d 'de' MMMM", { locale: ptBR })}
            </p>
          ) : (
            <h2 className="text-base font-semibold mb-4" style={{ color: 'var(--text)', fontFamily: 'var(--font-display)' }}>
              {format(selectedDay, "EEEE, d 'de' MMMM", { locale: ptBR })}
            </h2>
          )}

          {statusFilter === 'Completed' && (
            <div className="rounded-2xl p-5 mb-5" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <TrendingUp size={13} style={{ color: 'var(--gold)' }} />
                  <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-faint)' }}>Métricas do dia</span>
                </div>
                <span className="text-lg font-black" style={{ color: 'var(--gold)' }}>R$ {dayRevenue.toFixed(2)}</span>
              </div>
              <div className="flex items-end justify-between gap-3 h-24">
                {dayMetrics.map(m => (
                  <div key={m.status} className="flex-1 flex flex-col items-center justify-end h-full">
                    <span className="text-xs font-black mb-1" style={{ color: m.color }}>{m.count}</span>
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: `${Math.max((m.count / maxMetricCount) * 100, m.count > 0 ? 8 : 3)}%` }}
                      transition={{ duration: 0.6, ease: 'easeOut' }}
                      className="w-full rounded-t-lg"
                      style={{ background: m.color, opacity: m.count > 0 ? 0.85 : 0.15 }}
                    />
                    <span className="text-[9px] font-bold uppercase tracking-wide mt-2 text-center leading-tight" style={{ color: 'var(--text-faint)' }}>
                      {m.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {statusFilter === 'Completed' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
              {/* Horário */}
              <div className="rounded-2xl p-4" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
                <div className="flex items-center gap-1.5 mb-3">
                  <Clock size={12} style={{ color: 'var(--gold)' }} />
                  <span className="text-[9px] font-black uppercase tracking-widest" style={{ color: 'var(--text-faint)' }}>Horário</span>
                </div>
                {completedAppts.length ? (
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[9px] mb-0.5" style={{ color: 'var(--text-faint)' }}>Primeiro</p>
                      <p className="text-lg font-black" style={{ color: 'var(--text)' }}>{format(new Date(firstApptTime!), 'HH:mm')}</p>
                    </div>
                    <span className="text-sm" style={{ color: 'var(--text-faint)' }}>→</span>
                    <div className="text-right">
                      <p className="text-[9px] mb-0.5" style={{ color: 'var(--text-faint)' }}>Último</p>
                      <p className="text-lg font-black" style={{ color: 'var(--text)' }}>{format(new Date(lastApptTime!), 'HH:mm')}</p>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs" style={{ color: 'var(--text-faint)' }}>Sem atendimentos ainda</p>
                )}
              </div>

              {/* Clientes & Ticket médio */}
              <div className="rounded-2xl p-4" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
                <div className="flex items-center gap-1.5 mb-3">
                  <Users size={12} style={{ color: 'var(--gold)' }} />
                  <span className="text-[9px] font-black uppercase tracking-widest" style={{ color: 'var(--text-faint)' }}>Clientes & Ticket</span>
                </div>
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-2xl font-black" style={{ color: 'var(--text)' }}>{completedAppts.length}</p>
                    <p className="text-[9px]" style={{ color: 'var(--text-faint)' }}>atendidos</p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-black" style={{ color: 'var(--gold)' }}>R$ {avgTicket.toFixed(2)}</p>
                    <p className="text-[9px]" style={{ color: 'var(--text-faint)' }}>ticket médio</p>
                  </div>
                </div>
              </div>

              {/* Linha do dia */}
              <div className="rounded-2xl p-4" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
                <div className="flex items-center gap-1.5 mb-3">
                  <Activity size={12} style={{ color: 'var(--gold)' }} />
                  <span className="text-[9px] font-black uppercase tracking-widest" style={{ color: 'var(--text-faint)' }}>Linha do Dia</span>
                </div>
                {completedAppts.length ? (
                  <div className="flex items-end gap-1 h-12">
                    {completedAppts.map(a => (
                      <motion.div
                        key={a.id}
                        initial={{ height: 0 }}
                        animate={{ height: `${Math.max((totalPrice(a) / maxApptPrice) * 100, 10)}%` }}
                        transition={{ duration: 0.5 }}
                        className="flex-1 rounded-t"
                        style={{ background: 'var(--gold)', opacity: 0.8 }}
                        title={`${format(new Date(a.scheduledAt), 'HH:mm')} · R$ ${totalPrice(a).toFixed(2)}`}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="text-xs" style={{ color: 'var(--text-faint)' }}>Sem atendimentos ainda</p>
                )}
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
              <p className="font-medium">Nenhum agendamento nessa aba</p>
              <p className="text-xs mt-1">Os clientes podem agendar no seu perfil público</p>
            </div>
          ) : statusFilter === 'Completed' ? (
            <div className="space-y-2">
              {filteredAppts.map((appt) => (
                <motion.div
                  key={appt.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-center gap-3 p-3 rounded-xl"
                  style={{ background: STATUS_STYLES.Completed.bg, border: `1px solid ${STATUS_STYLES.Completed.border}` }}
                >
                  <div onClick={() => openModal(appt.id)} className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer">
                    <div className="text-center w-12 flex-shrink-0">
                      <p className="text-sm font-bold" style={{ color: 'var(--text)' }}>
                        {format(new Date(appt.scheduledAt), 'HH:mm')}
                      </p>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold truncate" style={{ color: 'var(--text)' }}>{appt.clientName}</p>
                      <p className="text-xs truncate" style={{ color: 'var(--text-faint)' }}>
                        {appt.serviceName} · <span style={{ color: 'var(--gold)' }}>R$ {totalPrice(appt).toFixed(2)}</span>
                      </p>
                    </div>
                  </div>
                  {appt.clientPhone && (
                    <button
                      onClick={(e) => { e.stopPropagation(); setOfferPickerApptId(appt.id); }}
                      className="flex items-center gap-1 px-3 py-2 rounded-lg text-[10px] font-black uppercase tracking-wide flex-shrink-0 transition-all"
                      style={{ background: 'rgba(52,211,153,0.12)', color: '#34d399', border: '1px solid rgba(52,211,153,0.25)' }}>
                      <Gift size={12} /> Oferta
                    </button>
                  )}
                </motion.div>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredAppts.map((appt) => {
                if (appt.status === 'InProgress') {
                  const secs = elapsedSeconds(appt);
                  return (
                    <motion.div
                      key={appt.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      onClick={() => openModal(appt.id)}
                      className="cursor-pointer glass-card p-5 relative overflow-hidden"
                      style={{ borderColor: 'rgba(77,158,255,0.3)', background: 'rgba(77,158,255,0.05)' }}
                    >
                      <div className="absolute top-0 left-0 right-0 h-[2px]" style={{ background: 'linear-gradient(90deg, transparent, #4D9EFF, transparent)' }} />
                      <div className="flex items-center gap-4">
                        {/* Avatar do cliente */}
                        <div className="relative flex-shrink-0">
                          <div className="w-16 h-16 rounded-2xl overflow-hidden flex items-center justify-center"
                            style={{ background: 'rgba(77,158,255,0.15)', border: '2px solid rgba(77,158,255,0.4)' }}>
                            {appt.clientPhotoUrl ? (
                              <img src={appt.clientPhotoUrl} alt={appt.clientName} className="w-full h-full object-cover" />
                            ) : (
                              <User size={26} style={{ color: '#4D9EFF' }} />
                            )}
                          </div>
                          <motion.div
                            className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center"
                            style={{ background: '#4D9EFF', border: '2px solid var(--bg, #0a0a0a)' }}
                            animate={{ scale: [1, 1.15, 1] }}
                            transition={{ duration: 1.4, repeat: Infinity }}
                          >
                            <Clock size={10} color="#fff" />
                          </motion.div>
                        </div>

                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-base truncate" style={{ color: 'var(--text)' }}>{appt.clientName}</p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            {appt.serviceImageUrl ? (
                              <img src={appt.serviceImageUrl} alt="" className="w-4 h-4 rounded object-cover flex-shrink-0" />
                            ) : (
                              <Scissors size={11} style={{ color: '#4D9EFF' }} />
                            )}
                            <p className="text-xs truncate" style={{ color: 'var(--text-faint)' }}>{appt.serviceName}</p>
                            {appt.professionalName && (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded flex-shrink-0" style={{ background: 'rgba(77,158,255,0.12)', color: 'var(--gold)' }}>
                                {appt.professionalName}
                              </span>
                            )}
                          </div>
                          {appt.notes && (
                            <p className="text-[11px] italic mt-1 truncate" style={{ color: 'var(--text-faint)' }}>"{appt.notes}"</p>
                          )}
                        </div>

                        <div className="text-right flex-shrink-0">
                          <p className="text-xl font-mono font-black tabular-nums" style={{ color: '#4D9EFF' }}>
                            {formatDuration(secs)}
                          </p>
                          <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-faint)' }}>
                            previsto: {appt.serviceDuration}min
                          </p>
                        </div>
                      </div>

                      {/* Itens vendidos no PDV */}
                      {appt.upsellItems?.some(i => i.isPdvSale) && (
                        <div className="mt-3 rounded-xl p-2.5 flex items-center justify-between text-xs" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
                          <span className="text-zinc-400">
                            {appt.upsellItems.filter(i => i.isPdvSale).length} {appt.upsellItems.filter(i => i.isPdvSale).length === 1 ? 'item vendido' : 'itens vendidos'}
                          </span>
                          <span className="font-black" style={{ color: 'var(--gold)' }}>Total R$ {totalPrice(appt).toFixed(2)}</span>
                        </div>
                      )}

                      <div className="flex gap-2 mt-4">
                        <button
                          onClick={(e) => { e.stopPropagation(); completeMutation.mutate(appt.id); }}
                          disabled={completeMutation.isPending}
                          className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all disabled:opacity-50"
                          style={{ background: 'linear-gradient(135deg, #4D9EFF, rgba(77,158,255,0.7))', color: '#fff' }}>
                          <CheckCircle size={14} /> Finalizar
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); cancelMutation.mutate(appt.id); }}
                          disabled={cancelMutation.isPending}
                          className="flex items-center justify-center gap-1 px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all disabled:opacity-50"
                          style={{ background: 'rgba(239,68,68,0.1)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.2)' }}>
                          <XCircle size={14} /> Cancelar
                        </button>
                      </div>
                    </motion.div>
                  );
                }

                const st = STATUS_STYLES[appt.status] ?? STATUS_STYLES.NoShow;
                return (
                  <motion.div
                    key={appt.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    onClick={() => openModal(appt.id)}
                    className="cursor-pointer flex items-center gap-4 p-4 rounded-xl flex-wrap sm:flex-nowrap transition-all hover:opacity-75"
                    style={{
                      background: st.bg,
                      border: `1px solid ${st.border}`,
                      borderLeft: `4px solid ${st.barColor}`,
                    }}>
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
                      <p className="font-semibold text-sm truncate" style={{ color: 'var(--text)' }}>
                        {appt.clientName || 'Cliente'}
                      </p>
                      {appt.clientPhone && (
                        <p className="text-[10px]" style={{ color: 'var(--text-faint)' }}>{appt.clientPhone}</p>
                      )}
                      <p className="text-xs mt-0.5" style={{ color: 'var(--text-faint)' }}>{appt.serviceName}</p>
                      <p className="text-xs font-semibold mt-0.5" style={{ color: 'var(--gold)' }}>
                        R$ {totalPrice(appt).toFixed(2)}
                        {(appt.upsellsTotal ?? 0) > 0 && (
                          <span style={{ color: 'var(--text-faint)', fontSize: '10px' }}> (+extras)</span>
                        )}
                      </p>
                      {appt.notes && (
                        <p className="text-[10px] italic mt-1" style={{ color: 'var(--text-faint)' }}>"{appt.notes}"</p>
                      )}
                    </div>

                    <div className="flex flex-col items-end gap-2 flex-shrink-0">
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-lg"
                        style={{ background: st.bg, color: st.text, border: `1px solid ${st.border}` }}>
                        {STATUS_LABEL[appt.status] ?? appt.status}
                      </span>

                      {appt.status === 'Pending' && (
                        <div className="flex gap-2">
                          <button onClick={(e) => { e.stopPropagation(); confirmMutation.mutate(appt.id); }} disabled={confirmMutation.isPending}
                            className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all disabled:opacity-50"
                            style={{ background: 'rgba(77,158,255,0.15)', color: '#4D9EFF', border: '1px solid rgba(77,158,255,0.25)' }}>
                            <CheckCircle size={13} /> Confirmar
                          </button>
                          <button onClick={(e) => { e.stopPropagation(); cancelMutation.mutate(appt.id); }} disabled={cancelMutation.isPending}
                            className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all disabled:opacity-50"
                            style={{ background: 'rgba(239,68,68,0.1)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.2)' }}>
                            <XCircle size={13} /> Recusar
                          </button>
                        </div>
                      )}

                      {appt.status === 'Confirmed' && (
                        <button onClick={(e) => { e.stopPropagation(); startMutation.mutate(appt.id); }} disabled={startMutation.isPending}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all disabled:opacity-50"
                          style={{ background: 'rgba(77,158,255,0.15)', color: '#4D9EFF', border: '1px solid rgba(77,158,255,0.25)' }}>
                          <Clock size={13} /> Iniciar
                        </button>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </motion.div>

        {/* PDV — Vender Produtos (painel único, fora dos cards) */}
        {statusFilter === 'InProgress' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.12 }}
            className="glass-panel p-6 mt-5"
          >
            <div className="flex items-center gap-2 mb-4">
              <Package size={15} style={{ color: 'var(--gold)' }} />
              <h2 className="text-base font-semibold" style={{ color: 'var(--text)', fontFamily: 'var(--font-display)' }}>
                PDV — Vender Produtos
              </h2>
            </div>

            {inProgressAppts.length === 0 ? (
              <p className="text-sm text-center py-8" style={{ color: 'var(--text-faint)' }}>
                Nenhum atendimento em andamento no momento.
              </p>
            ) : (
              <>
                {/* Seletor de cliente — só aparece com 2+ atendimentos simultâneos */}
                {inProgressAppts.length > 1 && (
                  <div className="flex gap-2 mb-4 overflow-x-auto pb-1">
                    {inProgressAppts.map(a => {
                      const active = pdvTarget?.id === a.id;
                      return (
                        <button
                          key={a.id}
                          onClick={() => setPdvTargetId(a.id)}
                          className="flex items-center gap-2 px-3 py-2 rounded-xl flex-shrink-0 transition-all"
                          style={{
                            background: active ? 'var(--gold)' : 'rgba(255,255,255,0.03)',
                            color: active ? '#000' : 'var(--text)',
                            border: `1px solid ${active ? 'var(--gold)' : 'rgba(255,255,255,0.08)'}`,
                          }}>
                          <User size={13} />
                          <span className="text-xs font-bold">{a.clientName}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {inProgressAppts.length === 1 && pdvTarget && (
                  <div className="flex items-center gap-2 mb-4 text-xs" style={{ color: 'var(--text-faint)' }}>
                    <User size={13} style={{ color: '#4D9EFF' }} />
                    Vendendo para <span className="font-bold" style={{ color: 'var(--text)' }}>{pdvTarget.clientName}</span>
                  </div>
                )}

                {!pdvTarget ? (
                  <p className="text-sm text-center py-6" style={{ color: 'var(--text-faint)' }}>
                    Selecione um cliente acima pra começar a vender.
                  </p>
                ) : (
                  <>
                    {/* Busca */}
                    <input
                      value={pdvSearch}
                      onChange={e => setPdvSearch(e.target.value)}
                      placeholder="Buscar produto..."
                      className="w-full bg-white/[0.02] border border-white/[0.06] rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-white/[0.15] mb-3"
                    />

                    {/* Grade de produtos — escala pra qualquer quantidade */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-72 overflow-y-auto pr-1 mb-4">
                      {pdvFilteredProducts.length === 0 ? (
                        <p className="col-span-full text-xs text-center py-6" style={{ color: 'var(--text-faint)' }}>
                          {storeProducts?.length ? 'Nenhum produto encontrado.' : 'Nenhum produto disponível.'}
                        </p>
                      ) : pdvFilteredProducts.map(p => (
                        <button
                          key={p.id}
                          onClick={() => sellProductMutation.mutate({ apptId: pdvTarget.id, productId: p.id })}
                          disabled={sellProductMutation.isPending}
                          className="glass-service-card !rounded-xl p-2.5 flex flex-col items-center text-center disabled:opacity-40"
                          style={cssVars}
                        >
                          <div className="w-12 h-12 rounded-lg overflow-hidden bg-zinc-900 flex items-center justify-center mb-1.5 border border-white/[0.06]">
                            {p.imageUrl ? <img src={p.imageUrl} alt="" className="w-full h-full object-cover" /> : <Package size={16} className="text-zinc-700" />}
                          </div>
                          <p className="text-[10px] font-bold text-white truncate w-full leading-tight">{p.name}</p>
                          <p className="text-[10px] font-black mt-0.5" style={{ color: 'var(--gold)' }}>R$ {p.price.toFixed(2)}</p>
                          <p className="text-[9px] text-zinc-600 mt-0.5">{p.stock} em estoque</p>
                        </button>
                      ))}
                    </div>

                    {/* Carrinho do cliente selecionado */}
                    {pdvTarget.upsellItems?.some(i => i.isPdvSale) && (
                      <div className="rounded-2xl p-4" style={{ background: 'rgba(77,158,255,0.05)', border: '1px solid rgba(77,158,255,0.15)' }}>
                        <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: 'var(--gold)' }}>
                          Carrinho — {pdvTarget.clientName}
                        </p>
                        <div className="space-y-2">
                          {pdvTarget.upsellItems.filter(i => i.isPdvSale).map(item => (
                            <div key={item.id} className="flex items-center justify-between gap-2">
                              <span className="text-sm text-white flex-1 truncate">{item.quantity}x {item.name}</span>
                              <span className="text-sm font-bold flex-shrink-0" style={{ color: 'var(--gold)' }}>R$ {item.finalPrice.toFixed(2)}</span>
                              <button
                                onClick={() => removeSaleItemMutation.mutate({ apptId: pdvTarget.id, itemId: item.id })}
                                disabled={removeSaleItemMutation.isPending}
                                className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 transition-all disabled:opacity-40"
                                style={{ background: 'rgba(239,68,68,0.12)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.25)' }}>
                                <X size={13} />
                              </button>
                            </div>
                          ))}
                        </div>
                        <div className="flex items-center justify-between pt-3 mt-3 border-t border-white/[0.08]">
                          <span className="text-sm font-bold text-white">Total do atendimento</span>
                          <span className="text-lg font-black" style={{ color: 'var(--gold)' }}>R$ {totalPrice(pdvTarget).toFixed(2)}</span>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </>
            )}
          </motion.div>
        )}
      </div>

      {/* MODAL DETALHADO */}
      <AnimatePresence>
        {modalOpen && selectedAppt && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 glass-modal-backdrop z-[100] flex items-center justify-center p-4" onClick={() => setModalOpen(false)}>
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="glass-modal w-full max-w-md rounded-[24px] max-h-[85vh] overflow-y-auto"
              onClick={e => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between p-5 border-b border-white/[0.04]">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl overflow-hidden flex items-center justify-center flex-shrink-0 border-2" style={{ borderColor: 'var(--gold)' }}>
                    {selectedAppt.clientPhotoUrl ? (
                      <img src={selectedAppt.clientPhotoUrl} alt={selectedAppt.clientName} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-zinc-800 flex items-center justify-center"><User size={16} className="text-zinc-500" /></div>
                    )}
                  </div>
                  <div>
                    <h2 className="font-bold text-sm text-white">{selectedAppt.clientName}</h2>
                    <div className="flex items-center gap-2 mt-0.5">
                      {selectedAppt.clientPhone && <p className="text-[10px] text-zinc-500">{selectedAppt.clientPhone}</p>}
                      <span className="text-[9px] font-black px-1.5 py-0.5 rounded uppercase tracking-wide"
                        style={{ background: STATUS_STYLES[selectedAppt.status]?.bg, color: STATUS_STYLES[selectedAppt.status]?.text }}>
                        {STATUS_LABEL[selectedAppt.status] || selectedAppt.status}
                      </span>
                    </div>
                  </div>
                </div>
                <button onClick={() => setModalOpen(false)} className="w-8 h-8 flex items-center justify-center rounded-full flex-shrink-0 bg-white/[0.04] text-zinc-400 hover:text-white border border-white/[0.06]">
                  <X size={14} />
                </button>
              </div>

              {/* Content */}
              <div className="p-5">
                {selectedAppt.status === 'InProgress' && (
                  <div className="rounded-2xl p-4 text-center mb-4" style={{ background: 'rgba(77,158,255,0.08)', border: '1px solid rgba(77,158,255,0.2)' }}>
                    <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: '#4D9EFF' }}>Cronômetro</p>
                    <p className="text-3xl font-mono font-black tabular-nums" style={{ color: '#4D9EFF' }}>
                      {formatDuration(elapsedSeconds(selectedAppt))}
                    </p>
                  </div>
                )}

                {selectedAppt.status === 'InProgress' && (
                  <div className="mb-4">
                    <div className="flex items-center gap-1.5 mb-2">
                      <Package size={12} style={{ color: 'var(--gold)' }} />
                      <p className="text-[10px] font-black uppercase tracking-widest text-zinc-500">Vender Produtos</p>
                    </div>
                    {!storeProducts?.length ? (
                      <p className="text-xs text-zinc-600 mb-2">Nenhum produto disponível na loja.</p>
                    ) : (
                      <div className="grid grid-cols-3 gap-2 mb-3">
                        {storeProducts.filter(p => p.stock > 0).map(p => (
                          <button
                            key={p.id}
                            onClick={() => sellProductMutation.mutate({ apptId: selectedAppt.id, productId: p.id })}
                            disabled={sellProductMutation.isPending}
                            className="glass-service-card !rounded-xl p-2 flex flex-col items-center text-center disabled:opacity-40"
                            style={cssVars}
                          >
                            <div className="w-10 h-10 rounded-lg overflow-hidden bg-zinc-900 flex items-center justify-center mb-1.5 border border-white/[0.06]">
                              {p.imageUrl ? <img src={p.imageUrl} alt="" className="w-full h-full object-cover" /> : <Package size={14} className="text-zinc-700" />}
                            </div>
                            <p className="text-[10px] font-bold text-white truncate w-full leading-tight">{p.name}</p>
                            <p className="text-[10px] font-black" style={{ color: 'var(--gold)' }}>R$ {p.price.toFixed(2)}</p>
                          </button>
                        ))}
                      </div>
                    )}

                    {selectedAppt.upsellItems?.some(i => i.isPdvSale) && (
                      <div className="glass-confirm-card p-3 space-y-2" style={cssVars}>
                        {selectedAppt.upsellItems.filter(i => i.isPdvSale).map(item => (
                          <div key={item.id} className="flex items-center justify-between text-xs">
                            <span className="text-zinc-300">{item.quantity}x {item.name}</span>
                            <div className="flex items-center gap-2">
                              <span className="font-bold" style={{ color: 'var(--gold)' }}>R$ {item.finalPrice.toFixed(2)}</span>
                              <button
                                onClick={() => removeSaleItemMutation.mutate({ apptId: selectedAppt.id, itemId: item.id })}
                                disabled={removeSaleItemMutation.isPending}
                                className="text-red-500 hover:text-red-400 disabled:opacity-40">
                                <X size={12} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="glass-confirm-card" style={cssVars}>
                  <div className="p-4 space-y-3 border-b border-white/[0.04]">
                    {[
                      { label: 'Data', value: format(new Date(selectedAppt.scheduledAt), "dd 'de' MMMM", { locale: ptBR }) },
                      { label: 'Horário', value: `${format(new Date(selectedAppt.scheduledAt), 'HH:mm')} - ${format(new Date(selectedAppt.endsAt), 'HH:mm')}` },
                      { label: 'Serviço', value: selectedAppt.serviceName },
                      { label: 'Duração', value: `${selectedAppt.serviceDuration} min` },
                    ].map(({ label, value }) => (
                      <div key={label} className="flex justify-between items-center">
                        <span className="text-[11px] text-zinc-500">{label}</span>
                        <span className="text-[11px] font-bold text-white">{value}</span>
                      </div>
                    ))}
                  </div>

                  {selectedAppt.upsellItems && selectedAppt.upsellItems.length > 0 && (
                    <div className="p-4 space-y-1.5 border-b border-white/[0.04]">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-zinc-500">{selectedAppt.serviceName}</span>
                        <span className="text-zinc-300">R$ {selectedAppt.servicePrice.toFixed(2)}</span>
                      </div>
                      {selectedAppt.upsellItems.map(item => (
                        <div key={item.id} className="flex justify-between text-[11px]">
                          <span className="text-zinc-500">+ {item.name}</span>
                          <span className="text-zinc-300">R$ {item.finalPrice.toFixed(2)}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="px-4 py-3">
                    <div className="flex justify-between items-center">
                      <span className="text-xs text-zinc-400">Total</span>
                      <span className="text-lg font-black" style={{ color: 'var(--gold)' }}>R$ {totalPrice(selectedAppt).toFixed(2)}</span>
                    </div>
                  </div>
                </div>

                {selectedAppt.notes && (
                  <div className="glass-confirm-card mt-3 p-4" style={cssVars}>
                    <p className="text-[10px] font-black uppercase tracking-widest mb-1 text-zinc-500">Notas</p>
                    <p className="text-sm italic text-zinc-300">"{selectedAppt.notes}"</p>
                  </div>
                )}

                {professionals && professionals.length > 0 && selectedAppt.status !== 'Cancelled' && selectedAppt.status !== 'Completed' && (
                  <div className="glass-confirm-card mt-3 p-4" style={cssVars}>
                    <p className="text-[10px] font-black uppercase tracking-widest mb-2 text-zinc-500">Profissional</p>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        onClick={() => assignProfessionalMutation.mutate({ id: selectedAppt.id, professionalId: null })}
                        disabled={assignProfessionalMutation.isPending}
                        className="px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all disabled:opacity-50"
                        style={{
                          background: !selectedAppt.professionalId ? 'rgba(77,158,255,0.15)' : 'rgba(255,255,255,0.03)',
                          color: !selectedAppt.professionalId ? '#4D9EFF' : '#888',
                          border: `1px solid ${!selectedAppt.professionalId ? 'rgba(77,158,255,0.3)' : 'rgba(255,255,255,0.06)'}`,
                        }}
                      >
                        Sem preferência
                      </button>
                      {professionals.map(p => {
                        const active = selectedAppt.professionalId === p.id;
                        return (
                          <button
                            key={p.id}
                            onClick={() => assignProfessionalMutation.mutate({ id: selectedAppt.id, professionalId: p.id })}
                            disabled={assignProfessionalMutation.isPending}
                            className="px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all disabled:opacity-50"
                            style={{
                              background: active ? 'rgba(77,158,255,0.15)' : 'rgba(255,255,255,0.03)',
                              color: active ? '#4D9EFF' : '#888',
                              border: `1px solid ${active ? 'rgba(77,158,255,0.3)' : 'rgba(255,255,255,0.06)'}`,
                            }}
                          >
                            {p.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Footer - Ações */}
              <div className="p-5 border-t border-white/[0.04] space-y-2">
                {selectedAppt.status === 'Pending' && (
                  <div className="flex gap-2">
                    <GlassButton onClick={() => confirmMutation.mutate(selectedAppt.id)} disabled={confirmMutation.isPending}
                      size="sm" className="flex-1 btn-magnetic" style={{ background: 'linear-gradient(135deg, #4D9EFF, rgba(77,158,255,0.8))', color: '#000', border: 'none' } as any}
                      contentClassName="flex items-center justify-center gap-2 font-black uppercase tracking-widest text-xs w-full">
                      <CheckCircle size={14} /> Confirmar
                    </GlassButton>
                    <GlassButton onClick={() => cancelMutation.mutate(selectedAppt.id)} disabled={cancelMutation.isPending}
                      size="sm" className="flex-1 btn-magnetic" style={{ background: 'rgba(239,68,68,0.12)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.25)' } as any}
                      contentClassName="flex items-center justify-center gap-2 font-black uppercase tracking-widest text-xs w-full">
                      <XCircle size={14} /> Recusar
                    </GlassButton>
                  </div>
                )}

                {selectedAppt.status === 'Confirmed' && (
                  <GlassButton onClick={() => startMutation.mutate(selectedAppt.id)} disabled={startMutation.isPending}
                    size="sm" className="w-full btn-magnetic" style={{ background: 'linear-gradient(135deg, #4D9EFF, rgba(77,158,255,0.8))', color: '#fff', border: 'none' } as any}
                    contentClassName="flex items-center justify-center gap-2 font-black uppercase tracking-widest text-xs w-full">
                    <Clock size={14} /> Iniciar Atendimento
                  </GlassButton>
                )}

                {selectedAppt.status === 'InProgress' && (
                  <>
                    <GlassButton onClick={() => completeMutation.mutate(selectedAppt.id)} disabled={completeMutation.isPending}
                      size="sm" className="w-full btn-magnetic" style={{ background: 'linear-gradient(135deg, #34d399, rgba(52,211,153,0.8))', color: '#000', border: 'none' } as any}
                      contentClassName="flex items-center justify-center gap-2 font-black uppercase tracking-widest text-xs w-full">
                      <CheckCircle size={14} /> Finalizar Atendimento
                    </GlassButton>
                    <GlassButton onClick={() => cancelMutation.mutate(selectedAppt.id)} disabled={cancelMutation.isPending}
                      size="sm" className="w-full btn-magnetic" style={{ background: 'rgba(239,68,68,0.12)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.25)' } as any}
                      contentClassName="flex items-center justify-center gap-2 font-black uppercase tracking-widest text-xs w-full">
                      <XCircle size={14} /> Cancelar Agendamento
                    </GlassButton>
                  </>
                )}

                {selectedAppt.status === 'Completed' && selectedAppt.clientPhone && (
                  <GlassButton onClick={() => { setModalOpen(false); setOfferPickerApptId(selectedAppt.id); }}
                    size="sm" className="w-full btn-magnetic" style={{ background: 'linear-gradient(135deg, #34d399, rgba(52,211,153,0.8))', color: '#000', border: 'none' } as any}
                    contentClassName="flex items-center justify-center gap-2 font-black uppercase tracking-widest text-xs w-full">
                    <Gift size={14} /> Escolher Oferta
                  </GlassButton>
                )}

                {selectedAppt.status !== 'Completed' && selectedAppt.clientPhone && (
                  <GlassButton onClick={() => openWhatsApp(selectedAppt)}
                    size="sm" className="w-full btn-magnetic" style={{ background: 'rgba(255,255,255,0.04)', color: '#fff', border: '1px solid rgba(255,255,255,0.08)' } as any}
                    contentClassName="flex items-center justify-center gap-2 font-black uppercase tracking-widest text-xs w-full">
                    <MessageCircle size={14} /> Enviar WhatsApp
                  </GlassButton>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODAL: ESCOLHER OFERTA */}
      <AnimatePresence>
        {offerPickerAppt && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 glass-modal-backdrop z-[150] flex items-center justify-center p-4" onClick={() => setOfferPickerApptId(null)}>
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="glass-modal w-full max-w-md rounded-[24px] max-h-[85vh] flex flex-col overflow-hidden"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-center justify-between p-5 border-b border-white/[0.04]">
                <div>
                  <h2 className="text-base font-bold text-white">Escolher Oferta</h2>
                  <p className="text-xs text-zinc-500 mt-0.5">para {offerPickerAppt.clientName}</p>
                </div>
                <button onClick={() => setOfferPickerApptId(null)} className="w-8 h-8 flex items-center justify-center rounded-full flex-shrink-0 bg-white/[0.04] text-zinc-400 hover:text-white border border-white/[0.06]">
                  <X size={14} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5">
                {offersLoading ? (
                  <div className="flex items-center justify-center py-14"><Loader2 className="animate-spin text-zinc-600" size={26} /></div>
                ) : !myOffers?.length ? (
                  <div className="text-center py-10">
                    <Gift size={30} className="text-zinc-700 mx-auto mb-3" />
                    <p className="text-sm font-bold text-white mb-1">Nenhuma oferta cadastrada</p>
                    <p className="text-xs text-zinc-500 mb-5">Crie ofertas com desconto pra reengajar seus clientes.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {myOffers.map(offer => (
                      <motion.div
                        key={offer.id}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => { openOfferWhatsApp(offerPickerAppt, offer); setOfferPickerApptId(null); }}
                        className="glass-service-card flex items-center gap-3 p-3 !rounded-xl cursor-pointer"
                        style={cssVars}
                      >
                        <div className="w-12 h-12 rounded-lg overflow-hidden flex-shrink-0 border border-white/[0.06] bg-zinc-900 flex items-center justify-center">
                          {offer.imageUrl ? (
                            <img src={offer.imageUrl} alt={offer.name} className="w-full h-full object-cover" />
                          ) : offer.itemType === 'Service' ? (
                            <Scissors size={16} className="text-zinc-700" />
                          ) : (
                            <Package size={16} className="text-zinc-700" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <h5 className="font-bold text-white text-[13px] truncate">{offer.name}</h5>
                            <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 flex-shrink-0">
                              -{offer.discountPercent.toFixed(0)}%
                            </span>
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-[11px] text-zinc-600 line-through">R$ {offer.originalPrice.toFixed(2)}</span>
                            <span className="text-[12px] font-black" style={{ color: 'var(--gold)' }}>R$ {offer.finalPrice.toFixed(2)}</span>
                          </div>
                        </div>
                        <MessageCircle size={16} className="text-zinc-600 flex-shrink-0" />
                      </motion.div>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-5 border-t border-white/[0.04]">
                <GlassButton
                  onClick={() => { setOfferPickerApptId(null); navigate('/ofertas'); }}
                  size="sm" className="w-full btn-magnetic" style={{ background: 'rgba(255,255,255,0.04)', color: '#fff', border: '1px solid rgba(255,255,255,0.08)' } as any}
                  contentClassName="flex items-center justify-center gap-2 font-black uppercase tracking-widest text-xs w-full">
                  <Plus size={14} /> Criar Nova Oferta
                </GlassButton>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODAL: ATENDIMENTO AVULSO (WALK-IN) */}
      <AnimatePresence>
        {walkInOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 glass-modal-backdrop z-[150] flex items-center justify-center p-4" onClick={() => setWalkInOpen(false)}>
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="glass-modal w-full max-w-md rounded-[24px] max-h-[85vh] flex flex-col overflow-hidden"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-center justify-between p-5 border-b border-white/[0.04]">
                <div className="flex items-center gap-2">
                  <UserPlus size={16} style={{ color: '#4D9EFF' }} />
                  <div>
                    <h2 className="text-base font-bold text-white">Atendimento Avulso</h2>
                    <p className="text-[11px] text-zinc-500">{walkInMode === 'schedule' ? 'Agendar para outro dia/horário' : 'Cliente chegou sem agendamento prévio'}</p>
                  </div>
                </div>
                <button onClick={() => setWalkInOpen(false)} className="w-8 h-8 flex items-center justify-center rounded-full flex-shrink-0 bg-white/[0.04] text-zinc-400 hover:text-white border border-white/[0.06]">
                  <X size={14} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {/* Serviço */}
                <div>
                  <label className="text-[10px] text-zinc-500 uppercase tracking-widest font-black mb-2 block">Serviço</label>
                  {myServices.length === 0 ? (
                    <p className="text-xs text-zinc-600">Carregando serviços...</p>
                  ) : (
                    <div className="space-y-2 max-h-40 overflow-y-auto">
                      {myServices.map(s => {
                        const active = walkInServiceId === s.id;
                        return (
                          <div
                            key={s.id}
                            onClick={() => setWalkInServiceId(s.id)}
                            className={`glass-service-card flex items-center justify-between p-3 !rounded-xl cursor-pointer ${active ? 'selected' : ''}`}
                            style={{ '--accent-rgb': '77,158,255' } as React.CSSProperties}
                          >
                            <div className="flex items-center gap-2">
                              <Scissors size={14} className="text-zinc-500" />
                              <span className="text-sm font-bold text-white">{s.name}</span>
                            </div>
                            <div className="text-right">
                              <span className="text-sm font-black" style={{ color: active ? '#4D9EFF' : '#999' }}>R$ {s.price.toFixed(2)}</span>
                              <p className="text-[10px] text-zinc-600">{s.durationMinutes}min</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-white/[0.06] bg-white/[0.015] p-3">
                  <label className="text-[10px] text-zinc-500 uppercase tracking-widest font-black mb-2 block">Quando</label>
                  <div className="flex gap-2 p-1 rounded-lg bg-white/[0.02] border border-white/[0.06]">
                    <button
                      type="button"
                      onClick={() => setWalkInMode('now')}
                      className="flex-1 py-2 rounded-md text-xs font-bold uppercase tracking-widest transition-all"
                      style={{
                        background: walkInMode === 'now' ? '#4D9EFF' : 'transparent',
                        color: walkInMode === 'now' ? '#fff' : 'var(--text-muted)',
                        boxShadow: walkInMode === 'now' ? '0 0 14px rgba(77,158,255,0.55), 0 0 2px rgba(77,158,255,0.8) inset' : 'none',
                      }}>
                      Atender agora
                    </button>
                    <button
                      type="button"
                      onClick={() => setWalkInMode('schedule')}
                      className="flex-1 py-2 rounded-md text-xs font-bold uppercase tracking-widest transition-all"
                      style={{
                        background: walkInMode === 'schedule' ? '#4D9EFF' : 'transparent',
                        color: walkInMode === 'schedule' ? '#fff' : 'var(--text-muted)',
                        boxShadow: walkInMode === 'schedule' ? '0 0 14px rgba(77,158,255,0.55), 0 0 2px rgba(77,158,255,0.8) inset' : 'none',
                      }}>
                      Agendar
                    </button>
                  </div>

                  {professionals && professionals.length > 0 && (
                    <div className="mt-3">
                      <label className="text-[10px] text-zinc-500 uppercase tracking-widest font-black mb-2 block">Profissional</label>
                      <div className="flex gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => setWalkInProfessionalId('')}
                          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all"
                          style={{
                            background: !walkInProfessionalId ? '#4D9EFF' : 'rgba(255,255,255,0.03)',
                            color: !walkInProfessionalId ? '#fff' : 'var(--text)',
                            border: `1px solid ${!walkInProfessionalId ? '#4D9EFF' : 'rgba(255,255,255,0.08)'}`,
                          }}>
                          Sem preferência
                        </button>
                        {professionals.map(p => {
                          const active = walkInProfessionalId === p.id;
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => setWalkInProfessionalId(p.id)}
                              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all"
                              style={{
                                background: active ? '#4D9EFF' : 'rgba(255,255,255,0.03)',
                                color: active ? '#fff' : 'var(--text)',
                                border: `1px solid ${active ? '#4D9EFF' : 'rgba(255,255,255,0.08)'}`,
                              }}>
                              <User size={12} /> {p.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {walkInMode === 'schedule' && (
                    <div className="mt-3">
                      <label className="text-[10px] text-zinc-500 uppercase tracking-widest font-black mb-2 block">Data</label>
                      <input
                        type="date"
                        value={walkInDate}
                        onChange={e => { setWalkInDate(e.target.value); setWalkInTime(''); }}
                        min={format(new Date(), 'yyyy-MM-dd')}
                        className="w-full bg-white/[0.02] border border-white/[0.06] rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-white/[0.12] transition-colors"
                      />

                      {walkInServiceId && walkInDate && (
                        <div className="mt-3">
                          <label className="text-[10px] text-zinc-500 uppercase tracking-widest font-black mb-2 block">Horário</label>
                          {loadingWalkInSlots ? (
                            <p className="text-xs text-zinc-600 flex items-center gap-2"><Loader2 size={12} className="animate-spin" /> Buscando horários...</p>
                          ) : walkInAvailableSlots.length === 0 ? (
                            <p className="text-xs text-zinc-600">Nenhum horário disponível nesse dia{walkInProfessionalId ? ' com esse profissional' : ''}.</p>
                          ) : (
                            <div className="flex gap-2 flex-wrap max-h-32 overflow-y-auto">
                              {walkInAvailableSlots.map(slot => {
                                const slotTime = format(new Date(slot.dateTime), 'HH:mm');
                                const active = walkInTime === slotTime;
                                return (
                                  <button
                                    key={slot.dateTime}
                                    type="button"
                                    onClick={() => setWalkInTime(slotTime)}
                                    className="px-3 py-1.5 rounded-lg text-xs font-bold transition-all"
                                    style={{
                                      background: active ? '#4D9EFF' : 'rgba(255,255,255,0.03)',
                                      color: active ? '#fff' : 'var(--text)',
                                      border: `1px solid ${active ? '#4D9EFF' : 'rgba(255,255,255,0.08)'}`,
                                    }}>
                                    {slotTime}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Cliente */}
                <div>
                  <label className="text-[10px] text-zinc-500 uppercase tracking-widest font-black mb-2 block">Nome do Cliente</label>
                  <input
                    value={walkInName}
                    onChange={e => setWalkInName(e.target.value)}
                    placeholder="Ex: João Silva"
                    className="w-full bg-white/[0.02] border border-white/[0.06] rounded-xl px-4 py-3 text-sm text-white placeholder:text-zinc-700 focus:outline-none focus:border-white/[0.12] transition-colors"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-zinc-500 uppercase tracking-widest font-black mb-2 block">WhatsApp (opcional)</label>
                  <input
                    value={walkInPhone}
                    onChange={e => setWalkInPhone(e.target.value)}
                    placeholder="Ex: 11999999999"
                    className="w-full bg-white/[0.02] border border-white/[0.06] rounded-xl px-4 py-3 text-sm text-white placeholder:text-zinc-700 focus:outline-none focus:border-white/[0.12] transition-colors"
                  />
                </div>
              </div>

              <div className="p-5 border-t border-white/[0.04]">
                {(() => {
                  const canSubmit = !!walkInServiceId && !!walkInName.trim() && (walkInMode === 'now' || (!!walkInDate && !!walkInTime));
                  return (
                    <GlassButton
                      disabled={!canSubmit || walkInMutation.isPending}
                      onClick={() => walkInMutation.mutate()}
                      size="sm" className="w-full btn-magnetic"
                      style={{
                        background: canSubmit ? 'linear-gradient(135deg, #4D9EFF, rgba(77,158,255,0.8))' : 'rgba(255,255,255,0.03)',
                        color: canSubmit ? '#fff' : '#555', border: 'none',
                      } as any}
                      contentClassName="flex items-center justify-center gap-2 font-black uppercase tracking-widest text-xs w-full">
                      {walkInMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : <><Clock size={14} /> {walkInMode === 'schedule' ? 'Agendar' : 'Adicionar à Fila'}</>}
                    </GlassButton>
                  );
                })()}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ANIMAÇÃO DE CONCLUSÃO */}
      <AnimatePresence>
        {completedCelebration && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 glass-modal-backdrop z-[200] flex items-center justify-center p-4"
            onClick={() => setCompletedCelebration(null)}
          >
            <motion.div
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              transition={{ type: 'spring', damping: 14 }}
              className="glass-modal rounded-[28px] p-10 flex flex-col items-center text-center max-w-xs"
              onClick={e => e.stopPropagation()}
            >
              <motion.div
                initial={{ scale: 0, rotate: -180 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', damping: 10, delay: 0.1 }}
                className="w-24 h-24 rounded-full flex items-center justify-center mb-5"
                style={{ background: 'rgba(52,211,153,0.12)', border: '2px solid rgba(52,211,153,0.35)', boxShadow: '0 0 60px rgba(52,211,153,0.2)' }}
              >
                <motion.div
                  animate={{ scale: [1, 1.15, 1] }}
                  transition={{ duration: 1, repeat: 2, delay: 0.4 }}
                >
                  <PartyPopper size={40} style={{ color: '#34d399' }} />
                </motion.div>
              </motion.div>
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
                <h3 className="text-xl font-black" style={{ color: 'var(--text)' }}>Atendimento Concluído!</h3>
                <p className="text-sm mt-2" style={{ color: 'var(--text-faint)' }}>
                  {completedCelebration.clientName} — {completedCelebration.serviceName}
                </p>
                <p className="text-lg font-bold mt-1" style={{ color: 'var(--gold)' }}>
                  R$ {totalPrice(completedCelebration).toFixed(2)}
                </p>
              </motion.div>
              <motion.button
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}
                onClick={() => setCompletedCelebration(null)}
                className="mt-6 px-8 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest"
                style={{ background: 'var(--gold)', color: '#000' }}>
                Fechar
              </motion.button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}