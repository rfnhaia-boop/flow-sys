import { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { dashboardApi, appointmentsApi, professionalsApi } from '../../api/services';
import type { ProfessionalItem } from '../../api/services';
import { api } from '../../api/client';
import { GlassButton } from '../../components/ui/glass-button';
import { Calendar, Users, DollarSign, Star, CheckCircle, XCircle, AlertCircle, Zap, TrendingUp, Download, UserPlus, UserCog, X, Loader2, User, Camera, ArrowRight, Clock, Activity } from 'lucide-react';
import { format, addDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import toast from 'react-hot-toast';
import type { Appointment } from '../../types';
import { OperationStatusBanner } from '../../components/controle/lifecycle/OperationStatusBanner';
import { SystemTutorial } from '../../components/SystemTutorial';
import { useAuth } from '../../contexts/AuthContext';
import { registerSystemTutorial } from '../../utils/systemTutorialBus';

const STATUS_LABEL: Record<string, string> = {
  Pending: 'Pendente', Confirmed: 'Confirmado', InProgress: 'Em andamento',
  Completed: 'Concluído', Cancelled: 'Cancelado', NoShow: 'Faltou',
};

const STATUS_STYLES: Record<string, { bg: string; text: string; border: string }> = {
  Pending:    { bg: 'rgba(77,158,255,0.12)', text: 'var(--gold)',       border: 'rgba(77,158,255,0.25)' },
  Confirmed:  { bg: 'rgba(77,158,255,0.12)', text: '#4D9EFF',          border: 'rgba(77,158,255,0.25)' },
  Completed:  { bg: 'rgba(55,138,221,0.12)', text: '#378ADD',          border: 'rgba(55,138,221,0.25)' },
  Cancelled:  { bg: 'rgba(239,68,68,0.12)',  text: '#ef4444',          border: 'rgba(239,68,68,0.25)' },
  InProgress: { bg: 'rgba(77,158,255,0.12)',text: '#4D9EFF',          border: 'rgba(77,158,255,0.25)' },
  NoShow:     { bg: 'rgba(255,255,255,0.05)',text: 'var(--text-faint)',border: 'rgba(255,255,255,0.08)' },
};

const STAT_COLORS = [
  { color: '#4D9EFF', icon: Calendar },
  { color: '#378ADD', icon: AlertCircle },
  { color: '#4D9EFF', icon: Users },
  { color: '#2FBF71', icon: DollarSign },
];

export function DashboardPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [tab, setTab] = useState<'agenda' | 'pendentes'>('agenda');
  const [viewMode, setViewMode] = useState<'cards' | 'list'>('cards');
  const [detailAppt, setDetailAppt] = useState<Appointment | null>(null);
  const [tutorialOpen, setTutorialOpen] = useState(false);

  // Tutorial do sistema: mostra automaticamente uma vez pra cada barbeiro (flag em localStorage)
  // e permite reabertura manual via botão "Ajuda" na Navbar (systemTutorialBus).
  useEffect(() => {
    if (!user?.id) return;
    const key = `flow_tutorial_seen_${user.id}`;
    if (!localStorage.getItem(key)) {
      setTutorialOpen(true);
    }
    registerSystemTutorial(() => setTutorialOpen(true));
    return () => registerSystemTutorial(null);
  }, [user?.id]);

  const closeTutorial = () => {
    setTutorialOpen(false);
    if (user?.id) localStorage.setItem(`flow_tutorial_seen_${user.id}`, '1');
  };

  // Ações rápidas
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [walkInMode, setWalkInMode] = useState<'now' | 'schedule'>('now');
  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [walkInServiceId, setWalkInServiceId] = useState('');
  const [walkInProfessionalId, setWalkInProfessionalId] = useState('');
  const [walkInDate, setWalkInDate] = useState('');
  const [walkInTime, setWalkInTime] = useState('');
  const [newProfOpen, setNewProfOpen] = useState(false);
  const [newProfName, setNewProfName] = useState('');
  const [newProfPhone, setNewProfPhone] = useState('');
  const [newProfPhoto, setNewProfPhoto] = useState<File | null>(null);
  const [newProfPreview, setNewProfPreview] = useState<string | null>(null);
  const newProfFileRef = useRef<HTMLInputElement>(null);

  const exportDashboard = () => {
    if (!dashboard) return;
    const lines = [
      `Relatório Dashboard — ${format(new Date(), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}`,
      '', `Avaliação média: ${dashboard.averageRating?.toFixed(1) ?? '—'}`,
      `Agendamentos hoje: ${dashboard.todayAppointments ?? 0}`,
      `Agendamentos pendentes: ${dashboard.pendingAppointments ?? 0}`,
      `Clientes este mês: ${dashboard.totalClientsThisMonth ?? 0}`,
      `Receita este mês: R$ ${(dashboard.revenueThisMonth ?? 0).toFixed(2)}`,
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `dashboard_${format(new Date(), 'yyyyMMdd')}.txt`; a.click();
    URL.revokeObjectURL(url);
  };

  const { data: subscription } = useQuery({
    queryKey: ['subscription-status'],
    queryFn: () => api.get('/subscriptions/status').then(r => r.data),
  });

  const { data: commissions } = useQuery({
    queryKey: ['my-commissions'],
    queryFn: () => api.get('/store/commissions').then(r => r.data),
  });

  const { data: dashboard, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: dashboardApi.get,
    refetchInterval: 30000,
  });

  const { data: agendaAppts, isLoading: loadingAgenda } = useQuery({
    queryKey: ['barber-appointments', format(selectedDate, 'yyyy-MM-dd')],
    queryFn: () => appointmentsApi.getBarber(format(selectedDate, 'yyyy-MM-dd')),
    refetchInterval: 15000,
  });

  const { data: allAppts } = useQuery({
    queryKey: ['barber-appointments-all'],
    queryFn: () => appointmentsApi.getBarber(format(new Date(), 'yyyy-MM-dd')),
    refetchInterval: 15000,
  });

  const { data: myProfile } = useQuery({
    queryKey: ['my-barber-profile'],
    queryFn: () => api.get('/barbers/me').then(r => r.data),
    enabled: walkInOpen,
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

  const { data: pendentes = [] } = useQuery({
    queryKey: ['barber-appointments-pending'],
    queryFn: () => appointmentsApi.getPending(),
    refetchInterval: 15000,
  });

  const completedToday = (dashboard?.todaySchedule ?? []).filter((a: Appointment) => a.status === 'Completed');
  const revenueToday = completedToday.reduce((sum: number, a: Appointment) => sum + (a.servicePrice || 0) + (a.upsellsTotal || 0), 0);

  // Métricas do dia selecionado (aba Agenda)
  const totalPrice = (a: Appointment) => (a.servicePrice || 0) + (a.upsellsTotal || 0);
  const dayCompleted = [...(agendaAppts ?? [])]
    .filter((a: Appointment) => a.status === 'Completed')
    .sort((a: Appointment, b: Appointment) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());
  const dayRevenue = dayCompleted.reduce((sum: number, a: Appointment) => sum + totalPrice(a), 0);
  const dayAvgTicket = dayCompleted.length ? dayRevenue / dayCompleted.length : 0;
  const dayFirstTime = dayCompleted[0]?.scheduledAt;
  const dayLastTime = dayCompleted[dayCompleted.length - 1]?.scheduledAt;
  const dayMaxPrice = Math.max(1, ...dayCompleted.map(totalPrice));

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
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      navigate('/agenda');
    },
    onError: () => toast.error(walkInMode === 'schedule' ? 'Erro ao criar agendamento.' : 'Erro ao criar encaixe.'),
  });

  const newProfMutation = useMutation({
    mutationFn: () => professionalsApi.create({ name: newProfName.trim(), phone: newProfPhone.trim() || undefined, photo: newProfPhoto || undefined }),
    onSuccess: () => {
      toast.success('Profissional cadastrado!');
      setNewProfOpen(false);
      setNewProfName('');
      setNewProfPhone('');
      setNewProfPhoto(null);
      setNewProfPreview(null);
      qc.invalidateQueries({ queryKey: ['my-professionals'] });
    },
    onError: () => toast.error('Erro ao cadastrar profissional.'),
  });

  const confirmMutation = useMutation({
    mutationFn: (id: string) => appointmentsApi.confirm(id),
    onSuccess: () => {
      toast.success('Agendamento confirmado! Cliente notificado.');
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['barber-appointments'] });
      qc.invalidateQueries({ queryKey: ['barber-appointments-pending'] });
    },
    onError: () => toast.error('Erro ao confirmar.'),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => appointmentsApi.cancel(id, 'Cancelado pelo barbeiro'),
    onSuccess: () => {
      toast.success('Agendamento cancelado.');
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['barber-appointments'] });
      qc.invalidateQueries({ queryKey: ['barber-appointments-pending'] });
    },
    onError: () => toast.error('Erro ao cancelar.'),
  });

  const stats = [
    { label: 'Hoje',         value: dashboard?.todayAppointments ?? 0 },
    { label: 'Pendentes',    value: dashboard?.pendingAppointments ?? 0 },
    { label: 'Clientes/mês', value: dashboard?.totalClientsThisMonth ?? 0 },
    { label: 'Receita/mês',  value: `R$ ${(dashboard?.revenueThisMonth ?? 0).toFixed(2)}` },
  ];

  const next7Days = Array.from({ length: 7 }, (_, i) => addDays(new Date(), i));

  if (isLoading) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="w-8 h-8 border-4 border-t-transparent rounded-full animate-spin" style={{ borderColor: 'var(--gold)', borderTopColor: 'transparent' }} />
    </div>
  );

  return (
    <div className="min-h-screen">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">

        <OperationStatusBanner />

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between mb-6 flex-wrap gap-3"
        >
          <h1 className="text-2xl font-bold" style={{ color: 'var(--text)', fontFamily: 'var(--font-display)' }}>
            Dashboard
          </h1>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-sm" style={{ color: 'var(--text-faint)' }}>
              <Star className="w-4 h-4" style={{ color: 'var(--gold)', fill: 'var(--gold)' }} />
              <span className="font-semibold" style={{ color: 'var(--text)' }}>{dashboard?.averageRating?.toFixed(1) ?? '—'}</span>
              <span>avaliação média</span>
            </div>
            <button
              onClick={exportDashboard}
              disabled={!dashboard}
              title="Exportar resumo"
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-medium transition-all disabled:opacity-40"
              style={{ color: 'var(--text-muted)', border: '1px solid rgba(255,255,255,0.06)', background: 'rgba(255,255,255,0.03)' }}
            >
              <Download size={14} /> Exportar
            </button>
          </div>
        </motion.div>

        {/* Hero do dia + ações rápidas */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="rounded-2xl p-6 mb-6 relative overflow-hidden"
          style={{
            background: 'linear-gradient(135deg, rgba(77,158,255,0.08), rgba(77,158,255,0.05))',
            border: '1px solid rgba(77,158,255,0.15)',
            backdropFilter: 'blur(16px)',
          }}
        >
          <div className="flex items-start justify-between gap-4 flex-wrap mb-5">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: 'var(--gold)' }}>Hoje</p>
              <p className="text-3xl sm:text-4xl font-black" style={{ color: 'var(--text)' }}>R$ {revenueToday.toFixed(2)}</p>
              <p className="text-xs mt-1" style={{ color: 'var(--text-faint)' }}>
                {completedToday.length} {completedToday.length === 1 ? 'atendimento concluído' : 'atendimentos concluídos'}
              </p>
            </div>
            <Link to="/agenda" className="flex items-center gap-1.5 text-xs font-bold px-4 py-2.5 rounded-xl transition-all hover:opacity-80 flex-shrink-0"
              style={{ background: 'rgba(255,255,255,0.04)', color: 'var(--text)', border: '1px solid rgba(255,255,255,0.08)' }}>
              Ver detalhes do dia <ArrowRight size={13} />
            </Link>
          </div>

          <div className="flex gap-3 flex-wrap">
            <GlassButton
              onClick={() => setWalkInOpen(true)}
              size="sm" className="btn-magnetic"
              style={{ background: '#4D9EFF', color: '#fff', border: 'none' } as any}
              contentClassName="flex items-center gap-2 font-black uppercase tracking-widest text-xs">
              <UserPlus size={14} /> Atendimento Avulso
            </GlassButton>
            <GlassButton
              onClick={() => setNewProfOpen(true)}
              size="sm" className="btn-magnetic"
              style={{ background: '#2FBF71', color: '#fff', border: 'none' } as any}
              contentClassName="flex items-center gap-2 font-black uppercase tracking-widest text-xs">
              <UserCog size={14} /> Novo Profissional
            </GlassButton>
          </div>
        </motion.div>

        {/* Banner assinatura inativa */}
        {subscription && !subscription.isActive && (
          <div className="rounded-2xl p-4 mb-6 flex items-center justify-between gap-4 flex-wrap relative overflow-hidden"
            style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(59, 130, 246, 0.25)' }}>
            <div className="absolute inset-0 bg-gradient-to-r from-blue-500/10 to-cyan-500/10 pointer-events-none" />
            <div className="flex items-center gap-3 relative z-10">
              <Zap className="w-5 h-5 flex-shrink-0 text-blue-400" />
              <div>
                <p className="font-semibold text-sm" style={{ color: 'var(--text)' }}>Sua assinatura está inativa</p>
                <p className="text-xs mt-1 text-gray-300">Assine o plano Pro por R$49/mês e desbloqueie todos os recursos.</p>
              </div>
            </div>
            <motion.button 
              onClick={() => navigate('/planos')}
              whileHover={{ scale: 1.06, y: -2 }}
              whileTap={{ scale: 0.95 }}
              animate={{ y: [0, -3, 0] }}
              transition={{ y: { duration: 2, repeat: Infinity, ease: 'easeInOut' } }}
              className="font-bold px-6 py-2.5 rounded-xl text-xs flex-shrink-0 text-white relative z-10 shadow-[0_0_15px_rgba(59,130,246,0.3)] transition-shadow hover:shadow-[0_0_25px_rgba(6,182,212,0.6)]"
              style={{ background: 'linear-gradient(to right, #3b82f6, #06b6d4)' }}>
              Ver planos
            </motion.button>
          </div>
        )}

        {subscription?.isActive && (
          <div className="rounded-2xl p-3 mb-6 flex items-center gap-3"
            style={{ background: 'rgba(77,158,255,0.08)', border: '1px solid rgba(77,158,255,0.2)' }}>
            <CheckCircle className="w-5 h-5 flex-shrink-0" style={{ color: '#4D9EFF' }} />
            <p className="text-sm" style={{ color: '#4D9EFF' }}>
              Plano Pro ativo · {subscription.daysRemaining} dias restantes
            </p>
            <button onClick={() => navigate('/planos')} className="ml-auto text-xs hover:underline flex-shrink-0" style={{ color: '#4D9EFF' }}>
              Renovar
            </button>
          </div>
        )}

        {/* Banner comissões */}
        {commissions && Number(commissions.pendingAmount) > 0 && (
          <div className="rounded-2xl p-3 mb-6 flex items-center gap-3"
            style={{ background: 'rgba(55,138,221,0.08)', border: '1px solid rgba(55,138,221,0.2)' }}>
            <TrendingUp className="w-5 h-5 flex-shrink-0" style={{ color: '#378ADD' }} />
            <p className="text-sm" style={{ color: '#378ADD' }}>
              Você tem <strong>R$ {Number(commissions.pendingAmount).toFixed(2)}</strong> em comissões da loja a receber.
            </p>
            <button onClick={() => navigate('/produtos')} className="ml-auto text-xs hover:underline flex-shrink-0" style={{ color: '#378ADD' }}>
              Ver detalhes
            </button>
          </div>
        )}

        {/* Cards de estatísticas */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {stats.map((stat, i) => {
            const { color, icon: Icon } = STAT_COLORS[i];
            return (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                className="rounded-2xl p-5"
                style={{
                  background: 'rgba(255,255,255,0.02)',
                  border: '1px solid rgba(255,255,255,0.06)',
                  backdropFilter: 'blur(16px)',
                  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06), 0 4px 24px rgba(0,0,0,0.15)',
                }}
              >
                <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-3"
                  style={{ background: `${color}15`, border: `1px solid ${color}20` }}>
                  <Icon className="w-5 h-5" style={{ color }} />
                </div>
                <p className="text-2xl font-bold" style={{ color: 'var(--text)' }}>{stat.value}</p>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-faint)' }}>{stat.label}</p>
              </motion.div>
            );
          })}
        </div>

        {/* Tabs */}
        <div className="rounded-xl p-1 flex gap-1 mb-4 w-fit"
          style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
          <TabBtn active={tab === 'agenda'} onClick={() => setTab('agenda')} label="Agenda" />
          <TabBtn active={tab === 'pendentes'} onClick={() => setTab('pendentes')}
            label={`Aguardando aprovação${pendentes.length > 0 ? ` (${pendentes.length})` : ''}`}
            highlight={pendentes.length > 0} />
        </div>

        {/* ABA AGENDA */}
        {tab === 'agenda' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl p-6"
            style={{
              background: 'rgba(255,255,255,0.02)',
              border: '1px solid rgba(255,255,255,0.06)',
              backdropFilter: 'blur(16px)',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06), 0 4px 24px rgba(0,0,0,0.15)',
            }}
          >
            {/* Seletor de data */}
            <div className="flex gap-2 overflow-x-auto pb-2 mb-5">
              {next7Days.map(day => {
                const isActive = selectedDate.toDateString() === day.toDateString();
                return (
                  <button
                    key={day.toISOString()}
                    onClick={() => setSelectedDate(day)}
                    className="flex-shrink-0 flex flex-col items-center p-3 rounded-xl transition-all w-16"
                    style={{
                      background: isActive ? 'rgba(77,158,255,0.12)' : 'rgba(255,255,255,0.02)',
                      border: isActive ? '2px solid #4D9EFF' : '1px solid rgba(255,255,255,0.06)',
                      boxShadow: isActive ? '0 0 16px rgba(77,158,255,0.15)' : 'none',
                    }}
                  >
                    <span className="text-[10px] uppercase tracking-wider capitalize" style={{ color: 'var(--text-faint)' }}>
                      {format(day, 'EEE', { locale: ptBR })}
                    </span>
                    <span className="text-lg font-bold" style={{ color: isActive ? '#4D9EFF' : 'var(--text)' }}>
                      {format(day, 'd')}
                    </span>
                  </button>
                );
              })}
            </div>

            <p className="text-xs font-medium mb-4" style={{ color: 'var(--text-faint)' }}>
              {format(selectedDate, "EEEE, d 'de' MMMM", { locale: ptBR })}
            </p>

            {/* Métricas do dia selecionado */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
              <div className="rounded-2xl p-4" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
                <div className="flex items-center gap-1.5 mb-3">
                  <Clock size={12} style={{ color: 'var(--gold)' }} />
                  <span className="text-[9px] font-black uppercase tracking-widest" style={{ color: 'var(--text-faint)' }}>Horário</span>
                </div>
                {dayCompleted.length ? (
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[9px] mb-0.5" style={{ color: 'var(--text-faint)' }}>Primeiro</p>
                      <p className="text-lg font-black" style={{ color: 'var(--text)' }}>{format(new Date(dayFirstTime!), 'HH:mm')}</p>
                    </div>
                    <span className="text-sm" style={{ color: 'var(--text-faint)' }}>→</span>
                    <div className="text-right">
                      <p className="text-[9px] mb-0.5" style={{ color: 'var(--text-faint)' }}>Último</p>
                      <p className="text-lg font-black" style={{ color: 'var(--text)' }}>{format(new Date(dayLastTime!), 'HH:mm')}</p>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs" style={{ color: 'var(--text-faint)' }}>Sem atendimentos concluídos</p>
                )}
              </div>

              <div className="rounded-2xl p-4" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
                <div className="flex items-center gap-1.5 mb-3">
                  <Users size={12} style={{ color: 'var(--gold)' }} />
                  <span className="text-[9px] font-black uppercase tracking-widest" style={{ color: 'var(--text-faint)' }}>Clientes & Ticket</span>
                </div>
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-2xl font-black" style={{ color: 'var(--text)' }}>{dayCompleted.length}</p>
                    <p className="text-[9px]" style={{ color: 'var(--text-faint)' }}>atendidos</p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-black" style={{ color: 'var(--gold)' }}>R$ {dayAvgTicket.toFixed(2)}</p>
                    <p className="text-[10px] font-medium" style={{ color: 'var(--text-muted)' }}>ticket médio</p>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl p-4" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-1.5">
                    <Activity size={12} style={{ color: 'var(--gold)' }} />
                    <span className="text-[9px] font-black uppercase tracking-widest" style={{ color: 'var(--text-faint)' }}>Faturamento</span>
                  </div>
                  <span className="text-sm font-black" style={{ color: 'var(--gold)' }}>R$ {dayRevenue.toFixed(2)}</span>
                </div>
                {dayCompleted.length ? (
                  <>
                    <div className="flex items-end gap-1 h-9">
                      {dayCompleted.map(a => (
                        <div
                          key={a.id}
                          className="flex-1 rounded-t"
                          style={{ height: `${Math.max((totalPrice(a) / dayMaxPrice) * 100, 10)}%`, background: 'var(--gold)', opacity: 0.85 }}
                          title={`${format(new Date(a.scheduledAt), 'HH:mm')} · R$ ${totalPrice(a).toFixed(2)}`}
                        />
                      ))}
                    </div>
                    <div className="flex gap-1 mt-1">
                      {dayCompleted.map(a => (
                        <div key={a.id} className="flex-1 text-center text-[8px] font-bold truncate" style={{ color: 'var(--text-muted)' }}>
                          {Math.round(totalPrice(a))}
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="text-xs" style={{ color: 'var(--text-faint)' }}>Sem atendimentos concluídos</p>
                )}
              </div>
            </div>

            {!loadingAgenda && !!agendaAppts?.length && (
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs" style={{ color: 'var(--text-faint)' }}>
                  {agendaAppts.length} {agendaAppts.length === 1 ? 'agendamento' : 'agendamentos'}
                </span>
                <div className="flex gap-1 p-1 rounded-lg" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                  <button
                    onClick={() => setViewMode('cards')}
                    className="px-3 py-1.5 rounded-md text-[10px] font-bold uppercase tracking-wider transition-all"
                    style={{ background: viewMode === 'cards' ? 'rgba(77,158,255,0.15)' : 'transparent', color: viewMode === 'cards' ? '#4D9EFF' : 'var(--text-faint)' }}>
                    Cards
                  </button>
                  <button
                    onClick={() => setViewMode('list')}
                    className="px-3 py-1.5 rounded-md text-[10px] font-bold uppercase tracking-wider transition-all"
                    style={{ background: viewMode === 'list' ? 'rgba(77,158,255,0.15)' : 'transparent', color: viewMode === 'list' ? '#4D9EFF' : 'var(--text-faint)' }}>
                    Lista
                  </button>
                </div>
              </div>
            )}

            {loadingAgenda ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-16 rounded-xl animate-pulse" style={{ background: 'rgba(255,255,255,0.04)' }} />
                ))}
              </div>
            ) : !agendaAppts?.length ? (
              <div className="text-center py-12" style={{ color: 'var(--text-faint)' }}>
                <Calendar className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p>Nenhum agendamento nesse dia.</p>
              </div>
            ) : viewMode === 'cards' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {agendaAppts.map((appt: Appointment) => {
                  const st = STATUS_STYLES[appt.status] ?? STATUS_STYLES.NoShow;
                  return (
                    <motion.div
                      key={appt.id}
                      initial={{ opacity: 0, scale: 0.97 }}
                      animate={{ opacity: 1, scale: 1 }}
                      onClick={() => setDetailAppt(appt)}
                      className="rounded-2xl p-4 cursor-pointer transition-all hover:opacity-80"
                      style={{ background: 'rgba(255,255,255,0.02)', border: `1px solid ${st.border}`, borderLeft: `3px solid ${st.text}` }}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-lg font-black" style={{ color: 'var(--text)' }}>{format(new Date(appt.scheduledAt), 'HH:mm')}</p>
                        <span className="text-[9px] px-2 py-0.5 rounded-lg font-semibold" style={{ background: st.bg, color: st.text, border: `1px solid ${st.border}` }}>
                          {STATUS_LABEL[appt.status] ?? appt.status}
                        </span>
                      </div>
                      <p className="text-sm font-semibold truncate" style={{ color: 'var(--text)' }}>{appt.clientName || 'Cliente'}</p>
                      <p className="text-xs truncate" style={{ color: 'var(--text-faint)' }}>{appt.serviceName}</p>
                      <p className="text-xs font-semibold mt-1" style={{ color: 'var(--gold)' }}>R$ {(appt.servicePrice + (appt.upsellsTotal || 0)).toFixed(2)}</p>
                    </motion.div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-3">
                {agendaAppts.map((appt: Appointment) => (
                  <AppointmentRow key={appt.id} appt={appt}
                    onConfirm={() => confirmMutation.mutate(appt.id)}
                    onCancel={() => cancelMutation.mutate(appt.id)}
                    confirming={confirmMutation.isPending}
                    cancelling={cancelMutation.isPending}
                    onClick={() => setDetailAppt(appt)}
                  />
                ))}
              </div>
            )}
          </motion.div>
        )}

        {/* ABA PENDENTES */}
        {tab === 'pendentes' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl p-6"
            style={{
              background: 'rgba(255,255,255,0.02)',
              border: '1px solid rgba(255,255,255,0.06)',
              backdropFilter: 'blur(16px)',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06), 0 4px 24px rgba(0,0,0,0.15)',
            }}
          >
            <p className="text-sm mb-4" style={{ color: 'var(--text-faint)' }}>
              Agendamentos que precisam da sua aprovação. Confirme ou cancele cada um.
            </p>
            {pendentes.length === 0 ? (
              <div className="text-center py-12" style={{ color: 'var(--text-faint)' }}>
                <CheckCircle className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p>Nenhum agendamento aguardando aprovação.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {pendentes.map((appt: Appointment) => (
                  <AppointmentRow key={appt.id} appt={appt}
                    onConfirm={() => confirmMutation.mutate(appt.id)}
                    onCancel={() => cancelMutation.mutate(appt.id)}
                    confirming={confirmMutation.isPending}
                    cancelling={cancelMutation.isPending}
                    showDate
                  />
                ))}
              </div>
            )}
          </motion.div>
        )}

      </div>

      {/* MODAL: ATENDIMENTO AVULSO */}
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
                      {walkInMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : (walkInMode === 'schedule' ? 'Agendar' : 'Adicionar à Fila')}
                    </GlassButton>
                  );
                })()}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODAL: NOVO PROFISSIONAL */}
      <AnimatePresence>
        {newProfOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 glass-modal-backdrop z-[150] flex items-center justify-center p-4" onClick={() => setNewProfOpen(false)}>
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-sm glass-modal rounded-[24px] flex flex-col overflow-hidden"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-center justify-between p-5 border-b border-white/[0.04]">
                <h2 className="text-base font-bold text-white">Novo Profissional</h2>
                <button onClick={() => setNewProfOpen(false)} className="w-8 h-8 flex items-center justify-center rounded-full bg-white/[0.04] text-zinc-400 hover:text-white border border-white/[0.06]">
                  <X size={14} />
                </button>
              </div>

              <div className="p-5 space-y-4">
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => newProfFileRef.current?.click()}
                    className="relative w-20 h-20 rounded-full overflow-hidden bg-zinc-900 border-2 border-dashed border-white/[0.12] flex items-center justify-center hover:border-[#4D9EFF]/50 transition-colors"
                  >
                    {newProfPreview ? (
                      <img src={newProfPreview} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <Camera size={20} className="text-zinc-600" />
                    )}
                  </button>
                  <input
                    ref={newProfFileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={e => {
                      const f = e.target.files?.[0];
                      if (f) { setNewProfPhoto(f); setNewProfPreview(URL.createObjectURL(f)); }
                    }}
                  />
                </div>

                <div>
                  <label className="text-[10px] text-zinc-500 uppercase tracking-widest font-black mb-2 block">Nome</label>
                  <input
                    value={newProfName}
                    onChange={e => setNewProfName(e.target.value)}
                    placeholder="Ex: João Silva"
                    className="w-full bg-white/[0.02] border border-white/[0.06] rounded-xl px-4 py-3 text-sm text-white placeholder:text-zinc-700 focus:outline-none focus:border-white/[0.12] transition-colors"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-zinc-500 uppercase tracking-widest font-black mb-2 block">WhatsApp (opcional)</label>
                  <input
                    value={newProfPhone}
                    onChange={e => setNewProfPhone(e.target.value)}
                    placeholder="Ex: 11999999999"
                    className="w-full bg-white/[0.02] border border-white/[0.06] rounded-xl px-4 py-3 text-sm text-white placeholder:text-zinc-700 focus:outline-none focus:border-white/[0.12] transition-colors"
                  />
                </div>
              </div>

              <div className="p-5 border-t border-white/[0.04]">
                <GlassButton
                  disabled={!newProfName.trim() || newProfMutation.isPending}
                  onClick={() => newProfMutation.mutate()}
                  className="w-full btn-magnetic"
                  style={{ background: newProfName.trim() ? 'linear-gradient(135deg, #4D9EFF, rgba(77,158,255,0.8))' : 'rgba(255,255,255,0.03)', color: newProfName.trim() ? '#000' : '#555', border: 'none' } as any}
                  contentClassName="flex items-center justify-center font-black uppercase tracking-widest w-full text-xs gap-2"
                >
                  {newProfMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : 'Cadastrar Profissional'}
                </GlassButton>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODAL: DETALHE DO AGENDAMENTO */}
      <AnimatePresence>
        {detailAppt && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 glass-modal-backdrop z-[150] flex items-center justify-center p-4" onClick={() => setDetailAppt(null)}>
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="glass-modal w-full max-w-sm rounded-[24px] overflow-hidden"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-center justify-between p-5 border-b border-white/[0.04]">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl overflow-hidden flex items-center justify-center flex-shrink-0 border-2" style={{ borderColor: 'var(--gold)' }}>
                    {detailAppt.clientPhotoUrl ? (
                      <img src={detailAppt.clientPhotoUrl} alt={detailAppt.clientName} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-zinc-800 flex items-center justify-center"><User size={16} className="text-zinc-500" /></div>
                    )}
                  </div>
                  <div>
                    <h2 className="font-bold text-sm text-white">{detailAppt.clientName}</h2>
                    {detailAppt.clientPhone && <p className="text-[10px] text-zinc-500">{detailAppt.clientPhone}</p>}
                  </div>
                </div>
                <button onClick={() => setDetailAppt(null)} className="w-8 h-8 flex items-center justify-center rounded-full flex-shrink-0 bg-white/[0.04] text-zinc-400 hover:text-white border border-white/[0.06]">
                  <X size={14} />
                </button>
              </div>

              <div className="p-5 space-y-3">
                <div className="glass-confirm-card p-4 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-[11px] text-zinc-500">Data</span>
                    <span className="text-[11px] font-bold text-white">{format(new Date(detailAppt.scheduledAt), "dd 'de' MMMM", { locale: ptBR })}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-[11px] text-zinc-500">Horário</span>
                    <span className="text-[11px] font-bold text-white">{format(new Date(detailAppt.scheduledAt), 'HH:mm')} - {format(new Date(detailAppt.endsAt), 'HH:mm')}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-[11px] text-zinc-500">Serviço</span>
                    <span className="text-[11px] font-bold text-white">{detailAppt.serviceName}</span>
                  </div>
                  <div className="flex justify-between items-center pt-2 border-t border-white/[0.04]">
                    <span className="text-xs font-bold text-zinc-300">Total</span>
                    <span className="text-base font-black" style={{ color: 'var(--gold)' }}>
                      R$ {(detailAppt.servicePrice + (detailAppt.upsellsTotal || 0)).toFixed(2)}
                    </span>
                  </div>
                </div>

                {detailAppt.notes && (
                  <div className="glass-confirm-card p-4">
                    <p className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500 mb-1">Notas</p>
                    <p className="text-sm italic text-zinc-300">"{detailAppt.notes}"</p>
                  </div>
                )}

                <div className="flex justify-center">
                  <span className="text-[10px] px-3 py-1 rounded-lg font-semibold"
                    style={{ background: (STATUS_STYLES[detailAppt.status] ?? STATUS_STYLES.NoShow).bg, color: (STATUS_STYLES[detailAppt.status] ?? STATUS_STYLES.NoShow).text, border: `1px solid ${(STATUS_STYLES[detailAppt.status] ?? STATUS_STYLES.NoShow).border}` }}>
                    {STATUS_LABEL[detailAppt.status] ?? detailAppt.status}
                  </span>
                </div>
              </div>

              <div className="p-5 border-t border-white/[0.04] space-y-2">
                {detailAppt.status === 'Pending' && (
                  <div className="flex gap-2">
                    <GlassButton
                      onClick={() => { confirmMutation.mutate(detailAppt.id); setDetailAppt(null); }}
                      disabled={confirmMutation.isPending}
                      size="sm" className="flex-1 btn-magnetic"
                      style={{ background: 'rgba(77,158,255,0.15)', color: '#4D9EFF', border: '1px solid rgba(77,158,255,0.25)' } as any}
                      contentClassName="flex items-center justify-center gap-2 font-black uppercase tracking-widest text-xs w-full">
                      Confirmar
                    </GlassButton>
                    <GlassButton
                      onClick={() => { cancelMutation.mutate(detailAppt.id); setDetailAppt(null); }}
                      disabled={cancelMutation.isPending}
                      size="sm" className="flex-1 btn-magnetic"
                      style={{ background: 'rgba(239,68,68,0.1)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.2)' } as any}
                      contentClassName="flex items-center justify-center gap-2 font-black uppercase tracking-widest text-xs w-full">
                      Recusar
                    </GlassButton>
                  </div>
                )}
                {detailAppt.clientPhone && (
                  <GlassButton
                    onClick={() => window.open(`https://wa.me/55${detailAppt.clientPhone!.replace(/\D/g, '')}`, '_blank')}
                    size="sm" className="w-full btn-magnetic"
                    style={{ background: 'rgba(255,255,255,0.04)', color: '#fff', border: '1px solid rgba(255,255,255,0.08)' } as any}
                    contentClassName="flex items-center justify-center gap-2 font-black uppercase tracking-widest text-xs w-full">
                    Enviar WhatsApp
                  </GlassButton>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODAL: TUTORIAL DO SISTEMA */}
      <AnimatePresence>
        {tutorialOpen && <SystemTutorial onClose={closeTutorial} />}
      </AnimatePresence>
    </div>
  );
}

function TabBtn({ active, onClick, label, highlight }: { active: boolean; onClick: () => void; label: string; highlight?: boolean }) {
  return (
    <button onClick={onClick}
      className="px-5 py-2 rounded-xl text-xs font-semibold uppercase tracking-wider transition-all"
      style={{
        background: active ? 'rgba(77,158,255,0.15)' : 'transparent',
        color: active ? '#4D9EFF' : highlight ? 'var(--gold)' : 'var(--text-faint)',
        border: active ? '1px solid rgba(77,158,255,0.3)' : '1px solid transparent',
        letterSpacing: '0.08em',
      }}>
      {label}
    </button>
  );
}

function AppointmentRow({ appt, onConfirm, onCancel, confirming, cancelling, showDate, onClick }: {
  appt: Appointment; onConfirm: () => void; onCancel: () => void;
  confirming: boolean; cancelling: boolean; showDate?: boolean; onClick?: () => void;
}) {
  const statusStyle = STATUS_STYLES[appt.status] ?? STATUS_STYLES.NoShow;
  return (
    <div onClick={onClick} className={`flex items-center gap-4 p-4 rounded-xl flex-wrap sm:flex-nowrap ${onClick ? 'cursor-pointer hover:opacity-80 transition-opacity' : ''}`}
      style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)' }}>
      <div className="text-center w-16 flex-shrink-0">
        {showDate && <p className="text-[10px]" style={{ color: 'var(--text-faint)' }}>{format(new Date(appt.scheduledAt), 'dd/MM')}</p>}
        <p className="text-lg font-bold" style={{ color: 'var(--text)' }}>{format(new Date(appt.scheduledAt), 'HH:mm')}</p>
        <p className="text-[10px]" style={{ color: 'var(--text-faint)' }}>{appt.serviceDuration}min</p>
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-sm truncate" style={{ color: 'var(--text)' }}>{appt.clientName || 'Cliente'}</p>
        <p className="text-xs" style={{ color: 'var(--text-faint)' }}>{appt.serviceName}</p>
        <p className="text-xs font-semibold mt-0.5" style={{ color: 'var(--gold)' }}>R$ {appt.servicePrice.toFixed(2)}</p>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
        <span className="text-[10px] px-2.5 py-1 rounded-lg font-semibold"
          style={{ background: statusStyle.bg, color: statusStyle.text, border: `1px solid ${statusStyle.border}` }}>
          {STATUS_LABEL[appt.status] ?? appt.status}
        </span>
        {appt.status === 'Pending' && (
          <>
            <button onClick={(e) => { e.stopPropagation(); onConfirm(); }} disabled={confirming}
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all disabled:opacity-50"
              style={{ background: 'rgba(77,158,255,0.15)', color: '#4D9EFF', border: '1px solid rgba(77,158,255,0.25)' }}>
              <CheckCircle size={13} /> Confirmar
            </button>
            <button onClick={(e) => { e.stopPropagation(); onCancel(); }} disabled={cancelling}
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all disabled:opacity-50"
              style={{ background: 'rgba(239,68,68,0.1)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.2)' }}>
              <XCircle size={13} /> Cancelar
            </button>
          </>
        )}
      </div>
    </div>
  );
}