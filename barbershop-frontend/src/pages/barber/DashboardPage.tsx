import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { dashboardApi, appointmentsApi } from '../../api/services';
import { api } from '../../api/client';
import { Calendar, Users, DollarSign, Star, CheckCircle, XCircle, AlertCircle, Zap, TrendingUp, Download } from 'lucide-react';
import { format, addDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Button } from '../../components/ui/Button';
import toast from 'react-hot-toast';
import type { Appointment } from '../../types';

const STATUS_LABEL: Record<string, string> = {
  Pending: 'Pendente', Confirmed: 'Confirmado', InProgress: 'Em andamento',
  Completed: 'Concluído', Cancelled: 'Cancelado', NoShow: 'Faltou',
};
const STATUS_COLOR: Record<string, string> = {
  Pending:   'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  Confirmed: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  Completed: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  Cancelled: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  InProgress:'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
  NoShow:    'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400',
};

export function DashboardPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [tab, setTab] = useState<'agenda' | 'pendentes'>('agenda');

  const exportDashboard = () => {
    if (!dashboard) return;
    const lines = [
      `Relatório Dashboard — ${format(new Date(), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}`,
      '',
      `Avaliação média: ${dashboard.averageRating?.toFixed(1) ?? '—'}`,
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

  // Pendentes: busca 30 dias à frente e filtra pendentes
  const { data: allAppts } = useQuery({
    queryKey: ['barber-appointments-all'],
    queryFn: () => appointmentsApi.getBarber(format(new Date(), 'yyyy-MM-dd')),
    refetchInterval: 15000,
  });

  const pendentes = (agendaAppts ?? []).filter((a: Appointment) => a.status === 'Pending');

  const confirmMutation = useMutation({
    mutationFn: (id: string) => appointmentsApi.confirm(id),
    onSuccess: () => {
      toast.success('Agendamento confirmado! Cliente notificado.');
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['barber-appointments'] });
    },
    onError: () => toast.error('Erro ao confirmar.'),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => appointmentsApi.cancel(id, 'Cancelado pelo barbeiro'),
    onSuccess: () => {
      toast.success('Agendamento cancelado.');
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['barber-appointments'] });
    },
    onError: () => toast.error('Erro ao cancelar.'),
  });

  const stats = [
    { label: 'Hoje',         value: dashboard?.todayAppointments ?? 0, icon: Calendar,    color: 'text-blue-500',   bg: 'bg-blue-50   dark:bg-blue-900/20'   },
    { label: 'Pendentes',    value: dashboard?.pendingAppointments ?? 0, icon: AlertCircle, color: 'text-amber-500',  bg: 'bg-amber-50  dark:bg-amber-900/20'  },
    { label: 'Clientes/mês', value: dashboard?.totalClientsThisMonth ?? 0, icon: Users,   color: 'text-green-500',  bg: 'bg-green-50  dark:bg-green-900/20'  },
    { label: 'Receita/mês',  value: `R$ ${(dashboard?.revenueThisMonth ?? 0).toFixed(2)}`, icon: DollarSign, color: 'text-purple-500', bg: 'bg-purple-50 dark:bg-purple-900/20' },
  ];

  const next7Days = Array.from({ length: 7 }, (_, i) => addDays(new Date(), i));

  if (isLoading) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="w-8 h-8 border-4 border-amber-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="min-h-screen">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">

        {/* Header */}
        <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
          <h1 className="text-3xl font-extrabold text-gray-900 dark:text-white">Dashboard</h1>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
              <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
              <span className="font-semibold">{dashboard?.averageRating?.toFixed(1) ?? '—'}</span>
              <span>avaliação média</span>
            </div>
            <button
              onClick={exportDashboard}
              disabled={!dashboard}
              title="Exportar resumo do dashboard"
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 text-sm transition-colors disabled:opacity-40">
              <Download size={14} /> Exportar
            </button>
          </div>
        </div>

        {/* Banner de assinatura */}
        {subscription && !subscription.isActive && (
          <div className="rounded-xl p-4 mb-6 flex items-center justify-between gap-4 flex-wrap" style={{ background: 'var(--gold-soft)', border: '1px solid var(--gold-line)' }}>
            <div className="flex items-center gap-3">
              <Zap className="w-5 h-5 flex-shrink-0" style={{ color: 'var(--gold)' }} />
              <div>
                <p className="font-semibold text-sm" style={{ color: 'var(--text)' }}>Sua assinatura está inativa</p>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-faint)' }}>Assine o plano Pro por R$49/mês e desbloqueie todos os recursos.</p>
              </div>
            </div>
            <button onClick={() => navigate('/planos')}
              className="font-semibold px-4 py-2 rounded-xl text-xs flex-shrink-0 transition-colors"
              style={{ background: 'var(--gold)', color: 'var(--bg)' }}>
              Ver planos
            </button>
          </div>
        )}

        {subscription?.isActive && (
          <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-2xl p-3 mb-6 flex items-center gap-3">
            <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />
            <p className="text-sm text-green-700 dark:text-green-400">
              Plano Pro ativo · {subscription.daysRemaining} dias restantes
            </p>
            <button onClick={() => navigate('/planos')} className="ml-auto text-xs text-green-600 dark:text-green-400 hover:underline flex-shrink-0">
              Renovar
            </button>
          </div>
        )}

        {/* Banner de comissões da loja */}
        {commissions && Number(commissions.pendingAmount) > 0 && (
          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-2xl p-3 mb-6 flex items-center gap-3">
            <TrendingUp className="w-5 h-5 text-blue-500 flex-shrink-0" />
            <p className="text-sm text-blue-700 dark:text-blue-400">
              Você tem <strong>R$ {Number(commissions.pendingAmount).toFixed(2)}</strong> em comissões da loja a receber.
            </p>
            <button onClick={() => navigate('/admin/produtos')} className="ml-auto text-xs text-blue-600 dark:text-blue-400 hover:underline flex-shrink-0">
              Ver detalhes
            </button>
          </div>
        )}

        {/* Cards de estatísticas */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {stats.map(stat => (
            <div key={stat.label} className="bg-white dark:bg-gray-800 rounded-2xl p-5 border border-gray-100 dark:border-gray-700 shadow-sm">
              <div className={`inline-flex p-2.5 rounded-xl ${stat.bg} mb-3`}>
                <stat.icon className={`w-5 h-5 ${stat.color}`} />
              </div>
              <p className="text-2xl font-extrabold text-gray-900 dark:text-white">{stat.value}</p>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-1.5 flex gap-1 mb-4 w-fit">
          <TabBtn active={tab === 'agenda'}   onClick={() => setTab('agenda')}   label="Agenda" />
          <TabBtn active={tab === 'pendentes'} onClick={() => setTab('pendentes')} label={`Aguardando aprovação ${pendentes.length > 0 ? `(${pendentes.length})` : ''}`} highlight={pendentes.length > 0} />
        </div>

        {/* ABA AGENDA */}
        {tab === 'agenda' && (
          <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-sm border border-gray-100 dark:border-gray-700 p-6">
            {/* Seletor de data */}
            <div className="flex gap-2 overflow-x-auto pb-2 mb-5">
              {next7Days.map(day => (
                <button
                  key={day.toISOString()}
                  onClick={() => setSelectedDate(day)}
                  className={`flex-shrink-0 flex flex-col items-center p-3 rounded-xl border-2 transition-all w-14 ${selectedDate.toDateString() === day.toDateString() ? 'border-amber-500 bg-amber-50 dark:bg-amber-900/30' : 'border-gray-200 dark:border-gray-700 hover:border-amber-300'}`}
                >
                  <span className="text-xs text-gray-400 capitalize">{format(day, 'EEE', { locale: ptBR })}</span>
                  <span className="text-lg font-bold text-gray-900 dark:text-white">{format(day, 'd')}</span>
                </button>
              ))}
            </div>

            <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-4">
              {format(selectedDate, "EEEE, d 'de' MMMM", { locale: ptBR })}
            </h2>

            {loadingAgenda ? (
              <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-16 bg-gray-100 dark:bg-gray-700 rounded-xl animate-pulse" />)}</div>
            ) : !agendaAppts?.length ? (
              <div className="text-center py-12 text-gray-400">
                <Calendar className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p>Nenhum agendamento nesse dia.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {agendaAppts.map((appt: Appointment) => (
                  <AppointmentRow key={appt.id} appt={appt}
                    onConfirm={() => confirmMutation.mutate(appt.id)}
                    onCancel={() => cancelMutation.mutate(appt.id)}
                    confirming={confirmMutation.isPending}
                    cancelling={cancelMutation.isPending}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* ABA PENDENTES */}
        {tab === 'pendentes' && (
          <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-sm border border-gray-100 dark:border-gray-700 p-6">
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
              Agendamentos que precisam da sua aprovação. Confirme ou cancele cada um.
            </p>
            {pendentes.length === 0 ? (
              <div className="text-center py-12 text-gray-400">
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
          </div>
        )}

      </div>
    </div>
  );
}

// ─── sub-componentes ─────────────────────────────────────────────────────────

function TabBtn({ active, onClick, label, highlight }: { active: boolean; onClick: () => void; label: string; highlight?: boolean }) {
  return (
    <button onClick={onClick}
      className={`px-5 py-2 rounded-xl text-sm font-medium transition-all ${active ? 'bg-amber-500 text-white shadow-md' : highlight ? 'text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/20' : 'text-gray-500 dark:text-gray-400 hover:text-gray-700'}`}>
      {label}
    </button>
  );
}

function AppointmentRow({ appt, onConfirm, onCancel, confirming, cancelling, showDate }: {
  appt: Appointment; onConfirm: () => void; onCancel: () => void;
  confirming: boolean; cancelling: boolean; showDate?: boolean;
}) {
  return (
    <div className="flex items-center gap-4 p-4 bg-gray-50 dark:bg-gray-900 rounded-2xl flex-wrap sm:flex-nowrap">
      <div className="text-center w-16 flex-shrink-0">
        {showDate && <p className="text-xs text-gray-400">{format(new Date(appt.scheduledAt), 'dd/MM')}</p>}
        <p className="text-lg font-bold text-gray-900 dark:text-white">{format(new Date(appt.scheduledAt), 'HH:mm')}</p>
        <p className="text-xs text-gray-400">{appt.serviceDuration}min</p>
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-gray-900 dark:text-white truncate">{appt.clientName || 'Cliente'}</p>
        <p className="text-sm text-gray-500 dark:text-gray-400">{appt.serviceName}</p>
        <p className="text-xs font-semibold text-amber-600 dark:text-amber-400">R$ {appt.servicePrice.toFixed(2)}</p>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
        <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${STATUS_COLOR[appt.status] ?? ''}`}>
          {STATUS_LABEL[appt.status] ?? appt.status}
        </span>
        {appt.status === 'Pending' && (
          <>
            <button onClick={onConfirm} disabled={confirming}
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-green-500 hover:bg-green-600 text-white text-xs font-medium transition-colors disabled:opacity-50">
              <CheckCircle size={14} /> Confirmar
            </button>
            <button onClick={onCancel} disabled={cancelling}
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-red-100 hover:bg-red-200 dark:bg-red-900/30 dark:hover:bg-red-900/50 text-red-600 dark:text-red-400 text-xs font-medium transition-colors disabled:opacity-50">
              <XCircle size={14} /> Cancelar
            </button>
          </>
        )}
      </div>
    </div>
  );
}
