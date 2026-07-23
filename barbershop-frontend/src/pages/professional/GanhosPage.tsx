import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Loader2, TrendingUp, Wallet, Building2, Calendar, Receipt, Users, 
  HandCoins, BarChart2, PieChart as PieIcon, Hourglass, Sparkles, 
  Target, Percent, Award, ArrowUpRight, HelpCircle, Activity, 
  CalendarDays, Scissors
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  PieChart, Pie, Cell, ResponsiveContainer, AreaChart, Area,
} from 'recharts';
import { professionalsApi } from '../../api/services';
import { format, startOfDay, endOfDay, startOfWeek, startOfMonth, differenceInCalendarDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';

type FilterKey = 'today' | 'week' | 'month' | 'custom';
type ViewKey = 'analytics' | 'overview';

const SPLIT_COLORS = ['#2FBF71', '#ef4444'];
const CATEGORY_COLORS = ['#4D9EFF', '#2FBF71', '#c9a35a', '#a855f7', '#ef4444'];
const MONTHLY_GOAL_DEFAULT = 5000;

export function GanhosPage() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<FilterKey>('month');
  const [view, setView] = useState<ViewKey>('analytics');
  const [customFrom, setCustomFrom] = useState(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
  const [customTo, setCustomTo] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [monthlyGoal, setMonthlyGoal] = useState(MONTHLY_GOAL_DEFAULT);
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalInput, setGoalInput] = useState(String(MONTHLY_GOAL_DEFAULT));

  const { data: me } = useQuery({
    queryKey: ['professional-me'],
    queryFn: () => professionalsApi.getMe(),
  });

  useEffect(() => {
    if (me) {
      const goal = me.monthlyGoal > 0 ? me.monthlyGoal : MONTHLY_GOAL_DEFAULT;
      setMonthlyGoal(goal);
      setGoalInput(String(goal));
    }
  }, [me]);

  const saveGoalMutation = useMutation({
    mutationFn: (amount: number) => professionalsApi.setMyGoal(amount),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['professional-me'] });
      toast.success('Meta atualizada!');
    },
    onError: () => toast.error('Erro ao salvar meta.'),
  });

  const now = new Date();
  const range = (() => {
    if (filter === 'today') return { from: startOfDay(now), to: endOfDay(now) };
    if (filter === 'week') return { from: startOfWeek(now, { weekStartsOn: 1 }), to: endOfDay(now) };
    if (filter === 'month') return { from: startOfMonth(now), to: endOfDay(now) };
    return { from: startOfDay(new Date(customFrom + 'T00:00:00')), to: endOfDay(new Date(customTo + 'T00:00:00')) };
  })();

  const { data: earnings, isLoading } = useQuery({
    queryKey: ['professional-earnings', me?.id, range.from.toISOString(), range.to.toISOString()],
    queryFn: () => professionalsApi.getEarnings(me!.id, range.from.toISOString(), range.to.toISOString()),
    enabled: !!me?.id,
  });

  const filters: { key: FilterKey; label: string }[] = [
    { key: 'today', label: 'Hoje' },
    { key: 'week', label: 'Semana' },
    { key: 'month', label: 'Mês' },
    { key: 'custom', label: 'Personalizado' },
  ];

  const byDayChart = (earnings?.byDay || []).map(d => ({
    ...d,
    label: format(new Date(d.date + 'T00:00:00'), 'dd/MM'),
    totalAmount: (d.professionalAmount || 0) + (d.shopAmount || 0),
  }));

  const splitChart = earnings && (earnings.totalProfessionalAmount > 0 || earnings.totalShopAmount > 0)
    ? [
        { name: 'Você', value: earnings.totalProfessionalAmount },
        { name: 'Barbearia', value: earnings.totalShopAmount },
      ]
    : [];

  // Cálculos de métricas extras
  const totalServices = earnings?.count ?? 0;
  const avgTicket = totalServices > 0 ? (earnings?.totalServiceRevenue ?? 0) / totalServices : 0;
  
  let bestDayLabel = '—';
  let bestDayRevenue = 0;
  if (earnings?.byDay && earnings.byDay.length > 0) {
    let maxRev = 0;
    let maxDay = null;
    for (const d of earnings.byDay) {
      const dayTotal = (d.professionalAmount || 0) + (d.shopAmount || 0);
      if (dayTotal > maxRev) {
        maxRev = dayTotal;
        maxDay = d;
      }
    }
    if (maxDay) {
      bestDayLabel = format(new Date(maxDay.date + 'T00:00:00'), 'dd/MM');
      bestDayRevenue = maxRev;
    }
  }

  const avgDailyRevenue = earnings?.byDay?.length 
    ? (earnings.totalServiceRevenue ?? 0) / earnings.byDay.length 
    : 0;

  const totalAmountForSplit = (earnings?.totalProfessionalAmount ?? 0) + (earnings?.totalShopAmount ?? 0);
  const percentPro = totalAmountForSplit > 0 
    ? Math.round(((earnings?.totalProfessionalAmount ?? 0) / totalAmountForSplit) * 100) 
    : 0;
  const percentShop = totalAmountForSplit > 0 ? 100 - percentPro : 0;

  // 1. Serviços mais lucrativos
  const serviceStats: Record<string, number> = {};
  (earnings?.items || []).forEach(item => {
    const name = item.serviceName || 'Outros';
    serviceStats[name] = (serviceStats[name] || 0) + (item.serviceRevenue || 0);
  });
  const topServicesChart = Object.entries(serviceStats)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);

  // 2. Horários de Pico
  const hourStats: Record<number, number> = {};
  for (let h = 8; h <= 20; h += 2) hourStats[h] = 0;
  (earnings?.items || []).forEach(item => {
    const date = new Date(item.scheduledAt);
    const hour = date.getHours();
    const groupHour = Math.floor(hour / 2) * 2;
    if (groupHour >= 8 && groupHour <= 20) {
      hourStats[groupHour] = (hourStats[groupHour] || 0) + 1;
    }
  });
  const hourChart = Object.entries(hourStats).map(([hour, count]) => ({
    hour: `${hour}h`,
    atendimentos: count,
  }));

  // 3. Atendimentos por Dia da Semana (Seg a Dom)
  const weekdayStats: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 0: 0 };
  (earnings?.items || []).forEach(item => {
    const date = new Date(item.scheduledAt);
    const day = date.getDay();
    weekdayStats[day] = (weekdayStats[day] || 0) + 1;
  });
  const weekdaysLabel = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const weekdayChart = [1, 2, 3, 4, 5, 6, 0].map(dayNum => ({
    name: weekdaysLabel[dayNum],
    atendimentos: weekdayStats[dayNum],
  }));

  // 4. Ganhos por Categoria
  const categoryStats: Record<string, number> = { 'Corte': 0, 'Barba': 0, 'Combo': 0, 'Sobrancelha': 0, 'Outros': 0 };
  (earnings?.items || []).forEach(item => {
    const name = (item.serviceName || '').toLowerCase();
    const rev = item.serviceRevenue || 0;
    if (name.includes('combo')) {
      categoryStats['Combo'] += rev;
    } else if (name.includes('corte')) {
      categoryStats['Corte'] += rev;
    } else if (name.includes('barba')) {
      categoryStats['Barba'] += rev;
    } else if (name.includes('sobrancelha')) {
      categoryStats['Sobrancelha'] += rev;
    } else {
      categoryStats['Outros'] += rev;
    }
  });
  const categoryChart = Object.entries(categoryStats)
    .map(([name, value]) => ({ name, value }))
    .filter(c => c.value > 0);

  const totalCategoryRevenue = categoryChart.reduce((sum, c) => sum + c.value, 0);

  // Inteligência de meta
  const liquidEarned = earnings?.totalProfessionalAmount ?? 0;
  const goalProgressPercent = Math.min(100, Math.round((liquidEarned / monthlyGoal) * 100));
  
  // Taxa de ocupação estimada (35 min médio por serviço, 8h por dia útil, no período selecionado)
  const daysInRange = Math.max(1, differenceInCalendarDays(range.to, range.from) + 1);
  const estimatedTotalWorkingMinutes = daysInRange * 8 * 60;
  const estimatedBusyMinutes = totalServices * 35;
  const occupancyRate = Math.min(100, Math.round((estimatedBusyMinutes / estimatedTotalWorkingMinutes) * 100));

  // Projeção p/ próximos 7 dias
  const projectedEarningsNext7Days = avgDailyRevenue * 7;

  return (
    <div className="min-h-screen pt-24 pb-16 px-4 sm:px-6 relative">
      {/* Premium background overlay */}
      <div className="fixed inset-0 bg-black/75 backdrop-blur-[4px] -z-10" />

      <div className="max-w-6xl mx-auto">
        <div className="flex items-center gap-2 mb-1">
          <Wallet size={14} className="text-[#4D9EFF] animate-pulse" />
          <span className="text-[10px] font-black uppercase tracking-widest text-[#4D9EFF]">Intelligence & Finance</span>
        </div>
        
        <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
          <h1 className="text-2xl font-black text-white tracking-tight" style={{ fontFamily: 'var(--font-display)' }}>
            Painel de Performance & Ganhos
          </h1>
          
          {/* View Switcher Tabs */}
          <div className="rounded-2xl p-1 flex gap-1.5"
            style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)' }}>
            <button 
              onClick={() => setView('analytics')} 
              className={`px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all flex items-center gap-2 ${view === 'analytics' ? 'bg-[#4D9EFF] text-white shadow-lg shadow-blue-500/20 border border-blue-400/20' : 'text-zinc-400 hover:text-white bg-transparent border border-transparent'}`}
            >
              <BarChart2 size={13} /> Dashboards & Métricas
            </button>
            <button 
              onClick={() => setView('overview')} 
              className={`px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all flex items-center gap-2 ${view === 'overview' ? 'bg-[#4D9EFF] text-white shadow-lg shadow-blue-500/20 border border-blue-400/20' : 'text-zinc-400 hover:text-white bg-transparent border border-transparent'}`}
            >
              <Receipt size={13} /> Extrato & Transações
            </button>
          </div>
        </div>

        {!!earnings?.pendingSettlementCount && (
          <div className="flex items-center gap-3 rounded-2xl p-4 mb-5 shadow-2xl relative overflow-hidden" 
            style={{ background: 'rgba(201,163,90,0.08)', border: '1px solid rgba(201,163,90,0.2)' }}>
            <div className="absolute top-0 left-0 w-1 h-full bg-[#c9a35a]" />
            <HandCoins size={20} style={{ color: '#c9a35a' }} className="flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-white">
                {earnings.pendingSettlementAmount >= 0
                  ? `R$ ${earnings.pendingSettlementAmount.toFixed(2)} a receber da barbearia`
                  : `R$ ${Math.abs(earnings.pendingSettlementAmount).toFixed(2)} a repassar pra barbearia`}
              </p>
              <p className="text-[10px]" style={{ color: 'var(--text-faint)' }}>{earnings.pendingSettlementCount} atendimento(s) pendentes de acerto financeiro</p>
            </div>
          </div>
        )}

        {/* Filtros de tempo premium */}
        <div className="flex items-center justify-between gap-4 mb-6 flex-wrap">
          <div className="flex gap-2 overflow-x-auto sm:overflow-visible -mx-4 px-4 sm:mx-0 sm:px-0">
            {filters.map(f => (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                className={`flex-shrink-0 text-[10px] uppercase tracking-wider font-extrabold px-5 py-2.5 rounded-xl transition-all border ${
                  filter === f.key 
                    ? 'border-[#4D9EFF]/30 text-white bg-[#4D9EFF]/10 shadow-[0_0_15px_rgba(77,158,255,0.1)]' 
                    : 'bg-zinc-950/40 text-zinc-400 border-zinc-800/80 hover:text-white hover:bg-zinc-900/40'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filter === 'custom' && (
            <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="flex items-center gap-3 bg-zinc-950/40 border border-zinc-800/80 backdrop-blur-md rounded-2xl p-2 shadow-2xl">
              <style dangerouslySetInnerHTML={{ __html: `
                input[type="date"] {
                  color-scheme: dark;
                  background: transparent !important;
                  border: none !important;
                  outline: none !important;
                  color: #fff !important;
                  font-weight: 700 !important;
                  font-size: 0.75rem !important;
                  cursor: pointer;
                  padding: 0px !important;
                  width: 95px !important;
                  box-shadow: none !important;
                }
                input[type="date"]::-webkit-datetime-edit {
                  background: transparent !important;
                  padding: 0px !important;
                }
                input[type="date"]::-webkit-datetime-edit-fields-wrapper {
                  background: transparent !important;
                  padding: 0px !important;
                }
                input[type="date"]::-webkit-datetime-edit-month-field,
                input[type="date"]::-webkit-datetime-edit-day-field,
                input[type="date"]::-webkit-datetime-edit-year-field {
                  background: transparent !important;
                  color: #fff !important;
                }
                input[type="date"]::-webkit-calendar-picker-indicator {
                  filter: invert(1);
                  cursor: pointer;
                  opacity: 0.65;
                  margin-left: 2px;
                  transition: opacity 0.2s;
                }
                input[type="date"]::-webkit-calendar-picker-indicator:hover {
                  opacity: 1;
                }
              `}} />
              <div className="flex items-center gap-2 bg-black/40 border border-zinc-800/60 px-3 py-1.5 rounded-xl hover:border-zinc-700 transition-all">
                <Calendar size={12} className="text-zinc-500" />
                <input
                  type="date"
                  value={customFrom}
                  onChange={e => setCustomFrom(e.target.value)}
                />
              </div>
              <span className="text-[10px] uppercase font-black text-zinc-500 tracking-wider">até</span>
              <div className="flex items-center gap-2 bg-black/40 border border-zinc-800/60 px-3 py-1.5 rounded-xl hover:border-zinc-700 transition-all">
                <Calendar size={12} className="text-zinc-500" />
                <input
                  type="date"
                  value={customTo}
                  onChange={e => setCustomTo(e.target.value)}
                />
              </div>
            </motion.div>
          )}
        </div>

        {isLoading ? (
          <div className="rounded-3xl p-16 text-center shadow-2xl relative overflow-hidden" style={{ background: 'rgba(15, 15, 15, 0.55)', border: '1px solid rgba(255,255,255,0.08)', backdropFilter: 'blur(16px)' }}>
            <Loader2 className="animate-spin mx-auto text-[#4D9EFF]" size={28} />
            <p className="text-xs text-zinc-500 mt-4 uppercase tracking-widest font-black">Processando Relatórios...</p>
          </div>
        ) : (
          <>
            {/* VIEW 1: GRÁFICOS E MÉTRICAS */}
            {view === 'analytics' && (
              <div className="space-y-6">
                
                {/* Metas, Ocupação e Projeções (IA Dashboard) */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Card Progresso Meta Mensal */}
                  <motion.div 
                    whileHover={{ y: -2 }}
                    className="rounded-2xl p-5 shadow-xl relative overflow-hidden border border-zinc-800/80 backdrop-blur-md flex flex-col justify-between h-[160px]"
                    style={{ background: 'rgba(15, 15, 15, 0.55)' }}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <Target size={15} className="text-amber-500 animate-pulse" />
                        <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Meta Mensal</span>
                      </div>
                      <button 
                        onClick={() => {
                          if (editingGoal) {
                            const val = Number(goalInput) || MONTHLY_GOAL_DEFAULT;
                            setMonthlyGoal(val);
                            setEditingGoal(false);
                            saveGoalMutation.mutate(val);
                          } else {
                            setEditingGoal(true);
                          }
                        }}
                        className="text-[9px] font-bold text-[#4D9EFF] hover:underline"
                      >
                        {editingGoal ? 'Salvar' : 'Ajustar'}
                      </button>
                    </div>

                    <div className="my-2">
                      {editingGoal ? (
                        <input
                          type="number"
                          value={goalInput}
                          onChange={e => setGoalInput(e.target.value)}
                          className="bg-zinc-900 border border-zinc-700 text-white rounded-lg px-2 py-1 text-sm font-black w-28 focus:outline-none focus:border-[#4D9EFF]"
                          autoFocus
                        />
                      ) : (
                        <p className="text-2xl font-black text-white">
                          R$ {liquidEarned.toFixed(0)} <span className="text-xs font-semibold text-zinc-500">/ R$ {monthlyGoal}</span>
                        </p>
                      )}
                    </div>

                    <div>
                      <div className="flex justify-between items-center text-[10px] font-bold text-zinc-400 mb-1">
                        <span>Progresso</span>
                        <span className="text-amber-500">{goalProgressPercent}%</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-zinc-900 overflow-hidden border border-zinc-800">
                        <div className="h-full rounded-full bg-gradient-to-r from-amber-600 to-amber-400" style={{ width: `${goalProgressPercent}%` }} />
                      </div>
                    </div>
                  </motion.div>

                  {/* Card Taxa de Ocupação */}
                  <motion.div 
                    whileHover={{ y: -2 }}
                    className="rounded-2xl p-5 shadow-xl border border-zinc-800/80 backdrop-blur-md flex flex-col justify-between h-[160px]"
                    style={{ background: 'rgba(15, 15, 15, 0.55)' }}
                  >
                    <div className="flex items-center gap-1.5">
                      <Percent size={15} className="text-emerald-400" />
                      <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Taxa de Ocupação</span>
                    </div>

                    <div className="flex items-baseline gap-2">
                      <p className="text-4xl font-black text-white">{occupancyRate}%</p>
                      <span className="text-[9px] uppercase font-extrabold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">Eficiente</span>
                    </div>

                    <p className="text-[10px] text-zinc-500 leading-normal">
                      Porcentagem do seu tempo de trabalho preenchido com agendamentos efetivos.
                    </p>
                  </motion.div>

                  {/* Card Projeção / IA Previsão */}
                  <motion.div 
                    whileHover={{ y: -2 }}
                    className="rounded-2xl p-5 shadow-xl border border-zinc-800/80 backdrop-blur-md flex flex-col justify-between h-[160px] relative overflow-hidden"
                    style={{ background: 'rgba(15, 15, 15, 0.55)' }}
                  >
                    <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500/5 blur-3xl pointer-events-none rounded-full" />
                    
                    <div className="flex items-center gap-1.5">
                      <Award size={15} className="text-blue-400" />
                      <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Projeção Próximos 7 Dias</span>
                    </div>

                    <div>
                      <p className="text-2xl font-black text-[#4D9EFF]">R$ {projectedEarningsNext7Days.toFixed(2)}</p>
                      <p className="text-[9px] text-zinc-500 mt-1 flex items-center gap-1">
                        <Activity size={10} className="text-zinc-500" /> Baseado na sua média diária atual
                      </p>
                    </div>

                    <div className="text-[9px] text-zinc-400 leading-relaxed bg-blue-500/5 border border-blue-500/10 p-2 rounded-lg flex items-center justify-between">
                      <span>Estimativa de ganhos futuros</span>
                      <ArrowUpRight size={12} className="text-blue-400" />
                    </div>
                  </motion.div>
                </div>

                {/* Métricas de Performance Rápida */}
                <div className="rounded-2xl p-5 shadow-xl border border-zinc-800/80 backdrop-blur-md" style={{ background: 'rgba(15, 15, 15, 0.55)' }}>
                  <div className="flex items-center gap-2 mb-4 text-[#4D9EFF]">
                    <Sparkles size={14} className="animate-spin" style={{ animationDuration: '4s' }} />
                    <h2 className="text-xs font-black uppercase tracking-widest">Resumo Financeiro Consolidado</h2>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                    <div>
                      <p className="text-[9px] uppercase tracking-widest text-zinc-500 font-bold mb-1">Faturamento Bruto</p>
                      <p className="text-xl font-black text-white">R$ {(earnings?.totalServiceRevenue ?? 0).toFixed(2)}</p>
                    </div>
                    <div>
                      <p className="text-[9px] uppercase tracking-widest text-zinc-500 font-bold mb-1">Seu Ganho Líquido</p>
                      <p className="text-xl font-black text-[#2FBF71]">R$ {liquidEarned.toFixed(2)}</p>
                    </div>
                    <div>
                      <p className="text-[9px] uppercase tracking-widest text-zinc-500 font-bold mb-1">Melhor Dia de Trabalho</p>
                      <p className="text-xl font-black text-white">{bestDayLabel} <span className="text-xs text-[#c9a35a] font-black">(R$ {bestDayRevenue.toFixed(0)})</span></p>
                    </div>
                    <div>
                      <p className="text-[9px] uppercase tracking-widest text-zinc-500 font-bold mb-1">Média Diária Faturada</p>
                      <p className="text-xl font-black text-blue-400">R$ {avgDailyRevenue.toFixed(2)}</p>
                    </div>
                  </div>
                </div>

                {/* ROW 1 GRÁFICOS: Curva Temporal & Você vs Barbearia */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  {/* Curva de Ganhos diários (AreaChart) */}
                  <div className="lg:col-span-2 rounded-2xl p-5 shadow-xl border border-zinc-800/80 backdrop-blur-md" style={{ background: 'rgba(15, 15, 15, 0.55)' }}>
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="text-sm font-bold text-white">Curva Temporal de Faturamento</h2>
                      <div className="flex items-center gap-1.5 text-[9px] font-bold text-zinc-500">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#4D9EFF]" />
                        <span>Faturamento Diário</span>
                      </div>
                    </div>
                    {byDayChart.length === 0 ? (
                      <div className="text-center py-16" style={{ color: 'var(--text-faint)' }}>
                        <TrendingUp size={28} className="mx-auto mb-2 opacity-30" />
                        <p className="text-xs">Nenhum atendimento no período.</p>
                      </div>
                    ) : byDayChart.length < 2 ? (
                      <div className="text-center py-16" style={{ color: 'var(--text-faint)' }}>
                        <TrendingUp size={28} className="mx-auto mb-2 opacity-30" />
                        <p className="text-xs">Só 1 dia com movimento até agora — o gráfico aparece quando tiver mais dados.</p>
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height={220}>
                        <AreaChart data={byDayChart} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
                          <defs>
                            <linearGradient id="areaGlow" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#4D9EFF" stopOpacity={0.25}/>
                              <stop offset="100%" stopColor="#4D9EFF" stopOpacity={0.0}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.02)" />
                          <XAxis dataKey="label" tick={{ fontSize: 9, fill: 'rgba(255,255,255,0.3)' }} />
                          <YAxis tick={{ fontSize: 9, fill: 'rgba(255,255,255,0.3)' }} tickFormatter={v => `R$${v}`} />
                          <Tooltip
                            formatter={(v: number) => [`R$ ${Number(v).toFixed(2)}`, 'Ganhos']}
                            contentStyle={{ borderRadius: '12px', border: '1px solid rgba(255,255,255,0.08)', background: '#0e0e10', color: '#fff', backdropFilter: 'blur(10px)' }}
                          />
                          <Area type="monotone" dataKey="totalAmount" stroke="#4D9EFF" strokeWidth={3} fillOpacity={1} fill="url(#areaGlow)" />
                        </AreaChart>
                      </ResponsiveContainer>
                    )}
                  </div>

                  {/* Donut Chart Você vs Barbearia */}
                  <div className="rounded-2xl p-5 flex flex-col justify-between shadow-xl border border-zinc-800/80 backdrop-blur-md" style={{ background: 'rgba(15, 15, 15, 0.55)' }}>
                    <h2 className="text-sm font-bold text-white mb-4">Repasse & Divisão</h2>
                    {splitChart.length === 0 ? (
                      <div className="text-center py-12 flex-1 flex items-center justify-center text-zinc-500 text-xs">
                        Sem dados.
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center flex-1 gap-4">
                        <div className="relative w-full h-[140px] flex items-center justify-center">
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                              <Pie data={splitChart} dataKey="value" cx="50%" cy="50%" innerRadius={42} outerRadius={60} stroke="none">
                                {splitChart.map((_, i) => <Cell key={i} fill={SPLIT_COLORS[i % SPLIT_COLORS.length]} />)}
                              </Pie>
                              <Tooltip formatter={(v: number) => `R$ ${Number(v).toFixed(2)}`} contentStyle={{ borderRadius: '12px', border: '1px solid rgba(255,255,255,0.08)', background: '#0e0e10', color: '#fff' }} />
                            </PieChart>
                          </ResponsiveContainer>
                          <div className="absolute flex flex-col items-center justify-center pointer-events-none">
                            <span className="text-[8px] text-zinc-500 uppercase tracking-widest font-black leading-none">Você leva</span>
                            <span className="text-base font-black text-[#2FBF71] mt-0.5">{percentPro}%</span>
                          </div>
                        </div>
                        <div className="space-y-1.5 w-full">
                          {splitChart.map((s, i) => (
                            <div key={s.name} className="flex items-center justify-between text-xs">
                              <span className="flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
                                <span className="w-2 h-2 rounded-full" style={{ background: SPLIT_COLORS[i % SPLIT_COLORS.length] }} />
                                {s.name} ({i === 0 ? percentPro : percentShop}%)
                              </span>
                              <span className="font-bold text-white">R$ {s.value.toFixed(2)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* ROW 2 GRÁFICOS (NOVOS!): Categoria de Serviços & Volume por Dia da Semana */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  {/* Ganhos por Categoria de Serviços */}
                  <div className="rounded-2xl p-5 flex flex-col justify-between shadow-xl border border-zinc-800/80 backdrop-blur-md" style={{ background: 'rgba(15, 15, 15, 0.55)' }}>
                    <div className="flex items-center gap-2 mb-4">
                      <Scissors size={14} className="text-[#4D9EFF]" />
                      <h2 className="text-sm font-bold text-white">Faturamento por Categoria</h2>
                    </div>
                    {categoryChart.length === 0 ? (
                      <div className="text-center py-12 flex-1 flex items-center justify-center text-zinc-500 text-xs">
                        Nenhum faturamento registrado.
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center flex-1 gap-4">
                        <div className="relative w-full h-[140px] flex items-center justify-center">
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                              <Pie data={categoryChart} dataKey="value" cx="50%" cy="50%" innerRadius={42} outerRadius={60} stroke="none">
                                {categoryChart.map((_, i) => <Cell key={i} fill={CATEGORY_COLORS[i % CATEGORY_COLORS.length]} />)}
                              </Pie>
                              <Tooltip formatter={(v: number) => `R$ ${Number(v).toFixed(2)}`} contentStyle={{ borderRadius: '12px', border: '1px solid rgba(255,255,255,0.08)', background: '#0e0e10', color: '#fff' }} />
                            </PieChart>
                          </ResponsiveContainer>
                          <div className="absolute flex flex-col items-center justify-center pointer-events-none">
                            <span className="text-[8px] text-zinc-500 uppercase tracking-widest font-black leading-none">Categoria</span>
                            <span className="text-xs font-black text-white mt-0.5">{categoryChart.length} Ativas</span>
                          </div>
                        </div>
                        <div className="space-y-1.5 w-full max-h-[120px] overflow-y-auto pr-1">
                          {categoryChart.map((c, i) => {
                            const pct = totalCategoryRevenue > 0 ? Math.round((c.value / totalCategoryRevenue) * 100) : 0;
                            return (
                              <div key={c.name} className="flex items-center justify-between text-xs">
                                <span className="flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
                                  <span className="w-2 h-2 rounded-full" style={{ background: CATEGORY_COLORS[i % CATEGORY_COLORS.length] }} />
                                  {c.name} ({pct}%)
                                </span>
                                <span className="font-bold text-white">R$ {c.value.toFixed(0)}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Volume por Dia da Semana */}
                  <div className="rounded-2xl p-5 shadow-xl border border-zinc-800/80 backdrop-blur-md" style={{ background: 'rgba(15, 15, 15, 0.55)' }}>
                    <div className="flex items-center gap-2 mb-4">
                      <CalendarDays size={14} className="text-[#4D9EFF]" />
                      <h2 className="text-sm font-bold text-white">Reservas por Dia da Semana</h2>
                    </div>
                    {totalServices === 0 ? (
                      <div className="text-center py-12 text-zinc-500 text-xs">Nenhum atendimento no período.</div>
                    ) : (
                      <ResponsiveContainer width="100%" height={220}>
                        <BarChart data={weekdayChart} margin={{ top: 10, right: 0, left: -25, bottom: 0 }}>
                          <defs>
                            <linearGradient id="weekdayGlow" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#2FBF71" stopOpacity={1}/>
                              <stop offset="100%" stopColor="#1a9452" stopOpacity={0.7}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.02)" vertical={false} />
                          <XAxis dataKey="name" tick={{ fontSize: 9, fill: 'rgba(255,255,255,0.3)' }} />
                          <YAxis tick={{ fontSize: 9, fill: 'rgba(255,255,255,0.3)' }} />
                          <Tooltip formatter={(v: number) => [v, 'Atendimentos']} contentStyle={{ borderRadius: '12px', border: '1px solid rgba(255,255,255,0.08)', background: '#0e0e10', color: '#fff' }} />
                          <Bar dataKey="atendimentos" fill="url(#weekdayGlow)" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </div>

                  {/* Horários de Pico */}
                  <div className="rounded-2xl p-5 shadow-xl border border-zinc-800/80 backdrop-blur-md" style={{ background: 'rgba(15, 15, 15, 0.55)' }}>
                    <div className="flex items-center gap-2 mb-4">
                      <Hourglass size={14} className="text-[#4D9EFF]" />
                      <h2 className="text-sm font-bold text-white">Volume por Faixa Horária</h2>
                    </div>
                    {totalServices === 0 ? (
                      <div className="text-center py-12 text-zinc-500 text-xs">Nenhum agendamento no período.</div>
                    ) : (
                      <ResponsiveContainer width="100%" height={220}>
                        <BarChart data={hourChart} margin={{ top: 10, right: 0, left: -25, bottom: 0 }}>
                          <defs>
                            <linearGradient id="hourGlow" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#c9a35a" stopOpacity={1}/>
                              <stop offset="100%" stopColor="#8d6f35" stopOpacity={0.7}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.02)" vertical={false} />
                          <XAxis dataKey="hour" tick={{ fontSize: 9, fill: 'rgba(255,255,255,0.3)' }} />
                          <YAxis tick={{ fontSize: 9, fill: 'rgba(255,255,255,0.3)' }} />
                          <Tooltip formatter={(v: number) => [v, 'Atendimentos']} contentStyle={{ borderRadius: '12px', border: '1px solid rgba(255,255,255,0.08)', background: '#0e0e10', color: '#fff' }} />
                          <Bar dataKey="atendimentos" fill="url(#hourGlow)" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </div>

                {/* ROW 3 GRÁFICOS: Top Serviços (2/3) & Melhores Clientes (1/3) */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  {/* Top 5 Serviços mais vendidos */}
                  <div className="lg:col-span-2 rounded-2xl p-5 shadow-xl border border-zinc-800/80 backdrop-blur-md" style={{ background: 'rgba(15, 15, 15, 0.55)' }}>
                    <div className="flex items-center gap-2 mb-4">
                      <PieIcon size={14} className="text-[#4D9EFF]" />
                      <h2 className="text-sm font-bold text-white">Serviços Mais Lucrativos (Top 5)</h2>
                    </div>
                    {topServicesChart.length === 0 ? (
                      <div className="text-center py-12 text-zinc-500 text-xs">Sem dados suficientes.</div>
                    ) : (
                      <ResponsiveContainer width="100%" height={180}>
                        <BarChart data={topServicesChart} layout="vertical" margin={{ top: 0, right: 0, left: 15, bottom: 0 }}>
                          <defs>
                            <linearGradient id="serviceGlow" x1="0" y1="0" x2="1" y2="0">
                              <stop offset="0%" stopColor="#4D9EFF" stopOpacity={0.6}/>
                              <stop offset="100%" stopColor="#4D9EFF" stopOpacity={1}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.02)" horizontal={false} />
                          <XAxis type="number" tick={{ fontSize: 9, fill: 'rgba(255,255,255,0.3)' }} />
                          <YAxis dataKey="name" type="category" tick={{ fontSize: 10, fill: '#fff' }} width={80} />
                          <Tooltip formatter={(v: number) => [`R$ ${Number(v).toFixed(2)}`, 'Faturamento']} contentStyle={{ borderRadius: '12px', border: '1px solid rgba(255,255,255,0.08)', background: '#0e0e10', color: '#fff' }} />
                          <Bar dataKey="value" fill="url(#serviceGlow)" radius={[0, 4, 4, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </div>

                  {/* Mini Tabela de Melhores Clientes */}
                  <div className="rounded-2xl p-5 shadow-xl border border-zinc-800/80 backdrop-blur-md" style={{ background: 'rgba(15, 15, 15, 0.55)' }}>
                    <div className="flex items-center gap-2 mb-4">
                      <Users size={14} className="text-[#c9a35a]" />
                      <h2 className="text-sm font-bold text-white">Clientes Recorrentes</h2>
                    </div>
                    {!(earnings?.topClients || []).length ? (
                      <div className="text-center py-12 text-zinc-500 text-xs">Nenhum cliente recorrente.</div>
                    ) : (
                      <div className="space-y-3 max-h-[180px] overflow-y-auto pr-1">
                        {earnings.topClients.slice(0, 3).map((c, i) => (
                          <div key={c.clientName + i} className="flex items-center justify-between border-b border-zinc-900 pb-2">
                            <div>
                              <p className="text-xs font-bold text-white truncate max-w-[120px]">{c.clientName}</p>
                              <p className="text-[9px] text-zinc-500">{c.count} atendimentos</p>
                            </div>
                            <span className="text-xs font-black text-[#2FBF71]">R$ {c.professionalAmount.toFixed(0)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* VIEW 2: EXTRATO & RESUMO TRADICIONAL */}
            {view === 'overview' && (
              <div className="space-y-6">
                {/* Cards de resumo originais re-estilizados */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-2xl p-4 shadow-xl border border-zinc-800/80 backdrop-blur-md" style={{ background: 'rgba(15, 15, 15, 0.55)' }}>
                    <TrendingUp size={16} style={{ color: '#c9a35a' }} className="mb-2" />
                    <p className="text-lg font-black text-white">R$ {(earnings?.totalServiceRevenue ?? 0).toFixed(2)}</p>
                    <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-faint)' }}>Valor total dos serviços</p>
                  </div>
                  <div className="rounded-2xl p-4 shadow-xl border border-zinc-800/80 backdrop-blur-md" style={{ background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.25)' }}>
                    <Building2 size={16} style={{ color: '#ef4444' }} className="mb-2" />
                    <p className="text-lg font-black text-white">R$ {(earnings?.totalShopAmount ?? 0).toFixed(2)}</p>
                    <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-faint)' }}>Comissão da barbearia</p>
                  </div>
                  <div className="rounded-2xl p-4 shadow-xl border border-emerald-500/25 backdrop-blur-md" style={{ background: 'linear-gradient(135deg, rgba(47,191,113,0.2), rgba(47,191,113,0.08))', border: '1px solid rgba(47,191,113,0.3)' }}>
                    <Wallet size={16} style={{ color: '#2FBF71' }} className="mb-2" />
                    <p className="text-lg font-black text-white">R$ {(earnings?.totalProfessionalAmount ?? 0).toFixed(2)}</p>
                    <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-faint)' }}>Seu ganho líquido</p>
                  </div>
                </div>

                {/* Melhores clientes */}
                {!!earnings?.topClients.length && (
                  <div className="rounded-2xl p-5 shadow-xl border border-zinc-800/80 backdrop-blur-md" style={{ background: 'rgba(15, 15, 15, 0.55)' }}>
                    <div className="flex items-center gap-2 mb-4">
                      <Users size={14} style={{ color: '#4D9EFF' }} />
                      <h2 className="text-sm font-bold text-white">Seus melhores clientes</h2>
                    </div>
                    <div className="space-y-2">
                      {earnings.topClients.map((c, i) => {
                        const max = earnings.topClients[0].professionalAmount || 1;
                        return (
                          <div key={c.clientName + i} className="flex items-center gap-3">
                            <span className="text-xs font-black w-4 flex-shrink-0" style={{ color: 'var(--text-faint)' }}>{i + 1}</span>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between mb-1">
                                <span className="text-xs font-semibold text-white truncate">{c.clientName}</span>
                                <span className="text-xs font-bold flex-shrink-0 ml-2" style={{ color: '#2FBF71' }}>R$ {c.professionalAmount.toFixed(2)}</span>
                              </div>
                              <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.06)' }}>
                                <div className="h-full rounded-full" style={{ width: `${(c.professionalAmount / max) * 100}%`, background: '#4D9EFF' }} />
                              </div>
                            </div>
                            <span className="text-[10px] flex-shrink-0" style={{ color: 'var(--text-faint)' }}>{c.count}x</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Extrato de Transações */}
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <Receipt size={14} style={{ color: '#4D9EFF' }} />
                    <h2 className="text-sm font-bold text-white">Extrato de Transações</h2>
                    <span className="text-[10px] px-1.5 py-0.5 rounded font-bold" style={{ background: 'rgba(255,255,255,0.06)', color: 'var(--text-faint)' }}>{earnings?.count ?? 0}</span>
                  </div>

                  {!earnings?.items.length ? (
                    <div className="rounded-2xl p-6 text-center flex flex-col items-center gap-2 shadow-xl border border-zinc-800/80 backdrop-blur-md" style={{ background: 'rgba(15, 15, 15, 0.55)' }}>
                      <Calendar size={18} style={{ color: 'var(--text-faint)' }} />
                      <p className="text-xs" style={{ color: 'var(--text-faint)' }}>Nenhum atendimento concluído nesse período.</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {earnings.items.map(item => (
                        <div key={item.id} className="rounded-xl p-3 shadow-md border border-zinc-800/80 backdrop-blur-md hover:border-zinc-700/80 transition-all" style={{ background: 'rgba(15, 15, 15, 0.55)' }}>
                          <div className="flex items-center justify-between mb-1.5">
                            <p className="text-xs font-bold text-white truncate">{format(new Date(item.scheduledAt), "dd/MM — HH:mm", { locale: ptBR })} · {item.clientName || 'Cliente'}</p>
                            <p className="text-xs font-black text-white flex-shrink-0 ml-2">R$ {item.serviceRevenue.toFixed(2)}</p>
                          </div>
                          <p className="text-[10px] mb-2" style={{ color: 'var(--text-faint)' }}>{item.serviceName}</p>
                          <div className="flex items-center justify-between text-[11px]">
                            <span style={{ color: '#ef4444' }}>Barbearia: -R$ {item.shopAmount.toFixed(2)}</span>
                            <span style={{ color: '#2FBF71' }} className="font-bold">Seu ganho: R$ {item.professionalAmount.toFixed(2)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
