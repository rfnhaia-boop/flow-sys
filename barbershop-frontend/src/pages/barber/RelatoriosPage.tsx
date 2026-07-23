import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '../../api/client';
import { couponsApi } from '../../api/services';
import toast from 'react-hot-toast';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  PieChart, Pie, Cell, ResponsiveContainer, LineChart, Line, Legend, AreaChart, Area
} from 'recharts';
import {
  DollarSign, Users, Calendar, TrendingUp, Sparkles,
  BarChart2, Activity, ChevronDown,
  ArrowUpRight, ArrowDownRight, Lightbulb, Zap, Star, Clock3, Tag, Gift, UserCheck
} from 'lucide-react';

const COLORS = ['#4D9EFF', '#2FBF71', '#c9a35a', '#a855f7', '#ef4444', '#f97316', '#06b6d4', '#84cc16'];

const WEEKDAY_PT: Record<string, string> = {
  Sunday: 'Dom', Monday: 'Seg', Tuesday: 'Ter',
  Wednesday: 'Qua', Thursday: 'Qui', Friday: 'Sex', Saturday: 'Sáb'
};

export function RelatoriosPage() {
  const [months, setMonths] = useState(6);
  const [isOpen, setIsOpen] = useState(false);
  const [couponPickerFor, setCouponPickerFor] = useState<string | null>(null);
  const [confirmSendFor, setConfirmSendFor] = useState<{ clientProfileId: string; clientUserId: string; couponId: string; couponTitle: string } | null>(null);
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['reports', months],
    queryFn: () => api.get(`/reports/revenue?months=${months}`).then(r => r.data),
  });

  const { data: myProfile } = useQuery({
    queryKey: ['my-barber-profile'],
    queryFn: () => api.get('/barbers/me').then(r => r.data),
  });

  const { data: activeCoupons } = useQuery({
    queryKey: ['active-coupons'],
    queryFn: () => couponsApi.getActive(),
  });
  const myCoupons = (activeCoupons || []).filter(c => !c.targetBarberId || c.targetBarberId === myProfile?.id);

  const grantMutation = useMutation({
    mutationFn: ({ couponId, clientUserId }: { couponId: string; clientUserId: string }) => couponsApi.grant(couponId, clientUserId),
    onSuccess: (res) => {
      if (res.success) {
        toast.success(res.message);
        setCouponPickerFor(null);
        setConfirmSendFor(null);
        qc.invalidateQueries({ queryKey: ['reports'] });
      } else {
        toast.error(res.message);
      }
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Erro ao enviar cupom.'),
  });

  const handleCouponClick = (client: any, couponId: string, couponTitle: string) => {
    if (client.couponsReceived > 0) {
      setConfirmSendFor({ clientProfileId: client.clientProfileId, clientUserId: client.clientUserId, couponId, couponTitle });
    } else {
      grantMutation.mutate({ couponId, clientUserId: client.clientUserId });
    }
  };

  const summary = data?.summary;
  const byMonth = data?.byMonth ?? [];
  const byService = data?.byService ?? [];
  const byWeekday = data?.byWeekday?.map((d: any) => ({ ...d, day: WEEKDAY_PT[d.day] ?? d.day })) ?? [];
  const byCategory = data?.byCategory ?? [];
  const byHour = (data?.byHour ?? []).map((h: any) => ({ ...h, label: `${h.hour}h` }));
  const topClients = data?.topClients ?? [];

  const totalRevenueVal = summary?.totalRevenue ?? 0;

  // Crescimento MoM
  let growthPercent = 0;
  let growthTrend: 'up' | 'down' | 'neutral' = 'neutral';
  if (byMonth.length >= 2) {
    const lastMonth = byMonth[byMonth.length - 1].revenue || 0;
    const prevMonth = byMonth[byMonth.length - 2].revenue || 0;
    if (prevMonth > 0) {
      growthPercent = Math.round(((lastMonth - prevMonth) / prevMonth) * 100);
      growthTrend = growthPercent > 0 ? 'up' : growthPercent < 0 ? 'down' : 'neutral';
    }
  }

  let heroService = '—';
  let heroServiceRev = 0;
  if (byService.length > 0) {
    const sorted = [...byService].sort((a: any, b: any) => b.revenue - a.revenue);
    heroService = sorted[0].service || '—';
    heroServiceRev = sorted[0].revenue || 0;
  }

  let peakWeekday = '—';
  let peakWeekdayCount = 0;
  if (byWeekday.length > 0) {
    const sorted = [...byWeekday].sort((a: any, b: any) => b.count - a.count);
    peakWeekday = sorted[0].day || '—';
    peakWeekdayCount = sorted[0].count || 0;
  }

  const projectedNextMonth = lastMonthRev => {
    return lastMonthRev * (1 + growthPercent / 100);
  };
  const lastMonthRevVal = byMonth.length > 0 ? byMonth[byMonth.length - 1].revenue : 0;
  const projectedVal = projectedNextMonth(lastMonthRevVal);

  const customRecommendations = [
    ...(peakWeekday !== '—' ? [{
      title: 'Estratégia para os dias de baixo movimento',
      description: `Seu pico é na(o) ${peakWeekday}, com ${peakWeekdayCount} agendamentos. Considere uma promoção nos dias mais vazios da semana para equilibrar a agenda.`,
      badgeColor: '#4D9EFF'
    }] : []),
    ...(heroService !== '—' ? [{
      title: 'Foque no seu serviço campeão',
      description: `${heroService} é seu serviço que mais fatura (R$ ${heroServiceRev.toFixed(2)} no período). Vale destacar ele nas redes sociais e considerar um combo com ele como carro-chefe.`,
      badgeColor: '#2FBF71'
    }] : []),
  ];

  const cards = [
    {
      label: 'Faturamento Total',
      value: `R$ ${totalRevenueVal.toFixed(2)}`,
      icon: DollarSign,
      color: '#2FBF71',
      bg: 'rgba(47,191,113,0.15)',
      border: 'rgba(47,191,113,0.25)',
      trendText: growthTrend === 'up' ? `+${growthPercent}% vs anterior` : growthTrend === 'down' ? `${growthPercent}% vs anterior` : 'Estável',
      trendIcon: growthTrend === 'neutral' ? Activity : (growthTrend === 'up' ? ArrowUpRight : ArrowDownRight)
    },
    {
      label: 'Atendimentos',
      value: summary?.totalAppointments ?? 0,
      icon: Calendar,
      color: '#4D9EFF',
      bg: 'rgba(77,158,255,0.15)',
      border: 'rgba(77,158,255,0.25)',
      trendText: 'Fluxo estável de clientes'
    },
    {
      label: 'Clientes Atendidos',
      value: summary?.totalClients ?? 0,
      icon: Users,
      color: '#a855f7',
      bg: 'rgba(168,85,247,0.15)',
      border: 'rgba(168,85,247,0.25)',
      trendText: 'Clientes únicos no período'
    },
    {
      label: 'Ticket Médio',
      value: `R$ ${Number(summary?.avgTicket ?? 0).toFixed(2)}`,
      icon: TrendingUp,
      color: '#c9a35a',
      bg: 'rgba(201,163,90,0.15)',
      border: 'rgba(201,163,90,0.25)',
      trendText: 'Por atendimento concluído'
    },
  ];

  const dropdownOptions = [
    { value: 3, label: 'Últimos 3 meses' },
    { value: 6, label: 'Últimos 6 meses' },
    { value: 12, label: 'Último ano' },
  ];
  const selectedOption = dropdownOptions.find(o => o.value === months) || dropdownOptions[1];

  return (
    <div className="min-h-screen pt-24 pb-16 px-4 sm:px-6 relative">
      <div className="fixed inset-0 bg-black/75 backdrop-blur-[3px] -z-10" />

      <div className="max-w-6xl mx-auto space-y-8">
        
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-4 border-b border-zinc-800/80 pb-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Sparkles size={14} className="text-[#4D9EFF] animate-pulse" />
              <span className="text-[10px] font-black uppercase tracking-widest text-[#4D9EFF]">Intelligence & Finance Hub</span>
            </div>
            <h1 className="text-2xl font-black text-white tracking-tight" style={{ fontFamily: 'var(--font-display)' }}>
              Painel Geral de Performance
            </h1>
            <p className="text-[11px] text-zinc-500 font-medium">Relatórios unificados, rankings de equipe e planos de ação</p>
          </div>

          <div className="relative">
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border text-xs font-black uppercase tracking-wider text-white transition-all min-w-[170px]"
              style={{
                background: 'rgba(15, 15, 15, 0.55)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
              }}
            >
              <span>{selectedOption.label}</span>
              <ChevronDown size={14} className={`text-zinc-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
            </button>

            <AnimatePresence>
              {isOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setIsOpen(false)} />
                  <motion.div
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 5 }}
                    className="absolute right-0 mt-2 w-full min-w-[170px] rounded-xl border p-1 z-40 shadow-2xl backdrop-blur-md"
                    style={{
                      background: 'rgba(15, 15, 15, 0.95)',
                      border: '1px solid rgba(255, 255, 255, 0.1)',
                    }}
                  >
                    {dropdownOptions.map(opt => (
                      <button
                        key={opt.value}
                        onClick={() => {
                          setMonths(opt.value);
                          setIsOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2 rounded-lg text-xs font-bold transition-all ${months === opt.value ? 'bg-[#4D9EFF] text-white shadow-md' : 'text-zinc-300 hover:bg-zinc-800/60 hover:text-white bg-transparent border-none'}`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Cards Resumo */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {cards.map((c, i) => (
            <div 
              key={c.label}
              className="rounded-2xl p-5 shadow-xl border backdrop-blur-md flex flex-col justify-between min-h-[140px]"
              style={{ 
                background: 'rgba(15, 15, 15, 0.55)', 
                borderColor: 'rgba(255, 255, 255, 0.08)' 
              }}
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="inline-flex p-2.5 rounded-xl border" style={{ background: c.bg, borderColor: c.border }}>
                    <c.icon size={16} style={{ color: c.color }} />
                  </div>
                  {c.trendText && c.trendIcon && (
                    <span className={`flex items-center text-[9px] font-black ${growthTrend === 'down' ? 'text-red-400' : 'text-emerald-400'}`}>
                      <c.trendIcon size={11} className="mr-0.5" />
                      {growthPercent}%
                    </span>
                  )}
                </div>
                {isLoading ? (
                  <div className="h-7 w-20 bg-zinc-800 rounded animate-pulse my-2" />
                ) : (
                  <p className="text-base font-black text-white mt-3">{c.value}</p>
                )}
              </div>
              <p className="text-[9px] text-zinc-500 font-bold uppercase tracking-wider mt-1.5 truncate">{c.label}</p>
            </div>
          ))}
        </div>

        {/* SECÇÃO 1: INSIGHTS RÁPIDOS & PROJEÇÕES */}
        {!isLoading && byService.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2 rounded-2xl p-5 shadow-2xl border flex flex-col justify-between relative overflow-hidden"
              style={{ background: 'rgba(15, 15, 15, 0.55)', borderColor: 'rgba(255, 255, 255, 0.08)' }}>
              <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/5 blur-3xl pointer-events-none rounded-full" />
              <div className="flex items-center gap-2 mb-3">
                <Lightbulb size={16} className="text-amber-500 animate-bounce" />
                <h3 className="text-xs font-black uppercase tracking-widest text-zinc-300">Insights Rápidos de Performance</h3>
              </div>
              <div className="space-y-2 text-xs text-zinc-400">
                <p>
                  🚀 <strong>Serviço Campeão:</strong> O faturamento líder vem de <strong>{heroService}</strong>, gerando <strong>R$ {heroServiceRev.toFixed(2)}</strong>. Concentre ações promocionais nele!
                </p>
                <p>
                  📅 <strong>Pico de Fluxo:</strong> Seu dia com mais movimento é <strong>{peakWeekday}</strong>, acumulando <strong>{peakWeekdayCount} agendamentos</strong>.
                </p>
              </div>
            </div>

            <div className="rounded-2xl p-5 shadow-2xl border flex flex-col justify-between relative overflow-hidden"
              style={{ background: 'rgba(15, 15, 15, 0.55)', borderColor: 'rgba(255, 255, 255, 0.08)' }}>
              <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500/5 blur-2xl pointer-events-none rounded-full" />
              <div className="flex items-center gap-2 mb-3">
                <Zap size={16} className="text-blue-400 animate-pulse" />
                <h3 className="text-xs font-black uppercase tracking-widest text-zinc-300">Projeção p/ Próximo Mês</h3>
              </div>
              <div>
                <p className="text-[10px] text-zinc-500 uppercase tracking-wider font-bold mb-1">Receita Estimada</p>
                <p className="text-lg font-black text-[#4D9EFF]">R$ {projectedVal ? projectedVal.toFixed(2) : '—'}</p>
                <p className="text-[9px] text-zinc-500 mt-1">Baseado na tendência histórica recente.</p>
              </div>
            </div>
          </div>
        )}

        {/* SECÇÃO 2: GRÁFICOS FINANCEIROS & FLUXO */}
        <div>
          <div className="flex items-center gap-2 mb-4 text-[#4D9EFF]">
            <BarChart2 size={16} />
            <h2 className="text-sm font-black uppercase tracking-wider text-white">Análise Gráfica Detalhada</h2>
          </div>
          
          <div className="space-y-4">
            {/* Row A: Curva Temporal (Line/Area) */}
            <div className="rounded-3xl p-6 shadow-xl border backdrop-blur-md"
              style={{ background: 'rgba(15, 15, 15, 0.55)', borderColor: 'rgba(255, 255, 255, 0.08)' }}>
              <h3 className="text-xs font-bold text-white mb-4">Evolução do Faturamento Mensal</h3>
              {isLoading ? (
                <div className="h-56 bg-zinc-900/40 rounded-2xl animate-pulse" />
              ) : byMonth.length < 2 ? (
                <div className="h-[200px] flex items-center justify-center text-center px-6">
                  <p className="text-xs text-zinc-500">Ainda não há histórico suficiente pra mostrar a evolução mês a mês. Volta aqui quando tiver mais de um mês de dados.</p>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={200}>
                  <AreaChart data={byMonth} margin={{ top: 10, right: 0, left: -25, bottom: 0 }}>
                    <defs>
                      <linearGradient id="areaGlowReport" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#c9a35a" stopOpacity={0.25}/>
                        <stop offset="100%" stopColor="#c9a35a" stopOpacity={0.0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.02)" />
                    <XAxis dataKey="month" tick={{ fontSize: 9, fill: 'rgba(255,255,255,0.3)' }} />
                    <YAxis tick={{ fontSize: 9, fill: 'rgba(255,255,255,0.3)' }} tickFormatter={v => `R$${v}`} />
                    <Tooltip
                      formatter={(v: any) => [`R$ ${Number(v).toFixed(2)}`, 'Receita']}
                      contentStyle={{ borderRadius: '12px', border: '1px solid rgba(255,255,255,0.08)', background: '#0e0e10', color: '#fff', backdropFilter: 'blur(10px)' }}
                    />
                    <Area type="monotone" dataKey="revenue" stroke="#c9a35a" strokeWidth={3} fillOpacity={1} fill="url(#areaGlowReport)" />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* Row B: Faturamento por Serviço & Dias da Semana */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-3xl p-6 shadow-xl border backdrop-blur-md flex flex-col justify-between" 
                style={{ background: 'rgba(15, 15, 15, 0.55)', borderColor: 'rgba(255, 255, 255, 0.08)' }}>
                <h3 className="text-xs font-bold text-white mb-4">Desempenho por Tipo de Serviço</h3>
                {isLoading ? (
                  <div className="h-48 bg-zinc-900/40 rounded-2xl animate-pulse" />
                ) : (
                  <div className="flex flex-col sm:flex-row items-center gap-6 flex-1 justify-center">
                    <div className="relative w-[120px] h-[120px] flex items-center justify-center">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={byService} dataKey="revenue" cx="50%" cy="50%" outerRadius={52} innerRadius={36} stroke="none">
                            {byService.map((_: any, i: number) => (
                              <Cell key={i} fill={COLORS[i % COLORS.length]} />
                            ))}
                          </Pie>
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="absolute flex flex-col items-center justify-center pointer-events-none">
                        <span className="text-[8px] text-zinc-500 uppercase tracking-widest font-black leading-none font-bold">Serviços</span>
                        <span className="text-[10px] font-black text-white mt-0.5">R$ {totalRevenueVal.toFixed(0)}</span>
                      </div>
                    </div>

                    <div className="flex-1 space-y-1.5 max-h-[140px] overflow-y-auto w-full pr-1">
                      {byService.map((s: any, i: number) => {
                        const pct = totalRevenueVal > 0 ? Math.round((s.revenue / totalRevenueVal) * 100) : 0;
                        return (
                          <div key={i} className="flex items-center gap-2 justify-between text-[11px] border-b border-zinc-900/60 pb-1">
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: COLORS[i % COLORS.length] }} />
                              <p className="font-semibold text-zinc-350 truncate max-w-[110px]">{s.service}</p>
                            </div>
                            <span className="font-black text-white">R$ {Number(s.revenue).toFixed(0)} ({pct}%)</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Dias da Semana */}
              <div className="rounded-3xl p-6 shadow-xl border backdrop-blur-md" 
                style={{ background: 'rgba(15, 15, 15, 0.55)', borderColor: 'rgba(255, 255, 255, 0.08)' }}>
                <h3 className="text-xs font-bold text-white mb-4">Fluxo de Agendamentos por Dia útil</h3>
                {isLoading ? (
                  <div className="h-48 bg-zinc-900/40 rounded-2xl animate-pulse" />
                ) : (
                  <ResponsiveContainer width="100%" height={180}>
                    <BarChart data={byWeekday} margin={{ top: 10, right: 0, left: -25, bottom: 0 }}>
                      <defs>
                        <linearGradient id="weekdayGlowReport" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#3b82f6" stopOpacity={1}/>
                          <stop offset="100%" stopColor="#1d4ed8" stopOpacity={0.7}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.02)" vertical={false} />
                      <XAxis dataKey="day" tick={{ fontSize: 9, fill: 'rgba(255,255,255,0.3)' }} />
                      <YAxis tick={{ fontSize: 9, fill: 'rgba(255,255,255,0.3)' }} />
                      <Tooltip formatter={(v: any) => [v, 'Atendimentos']} contentStyle={{ borderRadius: '12px', border: '1px solid rgba(255,255,255,0.08)', background: '#0e0e10', color: '#fff' }} />
                      <Bar dataKey="count" fill="url(#weekdayGlowReport)" radius={[4, 4, 0, 0]} maxBarSize={45} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Row C: Faturamento por Categoria & Volume por Faixa Horária */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-3xl p-6 shadow-xl border backdrop-blur-md flex flex-col justify-between"
                style={{ background: 'rgba(15, 15, 15, 0.55)', borderColor: 'rgba(255, 255, 255, 0.08)' }}>
                <h3 className="text-xs font-bold text-white mb-4">Faturamento por Categoria</h3>
                {isLoading ? (
                  <div className="h-48 bg-zinc-900/40 rounded-2xl animate-pulse" />
                ) : byCategory.length === 0 ? (
                  <div className="text-center py-12 text-zinc-500 text-xs">Sem dados suficientes.</div>
                ) : (
                  <div className="flex flex-col sm:flex-row items-center gap-6 flex-1 justify-center">
                    <div className="relative w-[120px] h-[120px] flex items-center justify-center">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={byCategory} dataKey="revenue" cx="50%" cy="50%" outerRadius={52} innerRadius={36} stroke="none">
                            {byCategory.map((_: any, i: number) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                          </Pie>
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="absolute flex flex-col items-center justify-center pointer-events-none">
                        <span className="text-[8px] text-zinc-500 uppercase tracking-widest font-black leading-none">Categorias</span>
                        <span className="text-[10px] font-black text-white mt-0.5">{byCategory.length} ativas</span>
                      </div>
                    </div>
                    <div className="flex-1 space-y-1.5 max-h-[140px] overflow-y-auto w-full pr-1">
                      {byCategory.map((c: any, i: number) => {
                        const pct = totalRevenueVal > 0 ? Math.round((c.revenue / totalRevenueVal) * 100) : 0;
                        return (
                          <div key={i} className="flex items-center gap-2 justify-between text-[11px] border-b border-zinc-900/60 pb-1">
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: COLORS[i % COLORS.length] }} />
                              <p className="font-semibold text-zinc-350 truncate max-w-[110px]">{c.category}</p>
                            </div>
                            <span className="font-black text-white">R$ {Number(c.revenue).toFixed(0)} ({pct}%)</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="rounded-3xl p-6 shadow-xl border backdrop-blur-md"
                style={{ background: 'rgba(15, 15, 15, 0.55)', borderColor: 'rgba(255, 255, 255, 0.08)' }}>
                <div className="flex items-center gap-2 mb-4">
                  <Clock3 size={13} className="text-[#c9a35a]" />
                  <h3 className="text-xs font-bold text-white">Volume por Faixa Horária</h3>
                </div>
                {isLoading ? (
                  <div className="h-48 bg-zinc-900/40 rounded-2xl animate-pulse" />
                ) : byHour.length === 0 ? (
                  <div className="text-center py-12 text-zinc-500 text-xs">Sem dados suficientes.</div>
                ) : (
                  <ResponsiveContainer width="100%" height={180}>
                    <BarChart data={byHour} margin={{ top: 10, right: 0, left: -25, bottom: 0 }}>
                      <defs>
                        <linearGradient id="hourGlowReport" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#c9a35a" stopOpacity={1}/>
                          <stop offset="100%" stopColor="#8a6a2f" stopOpacity={0.7}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.02)" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 9, fill: 'rgba(255,255,255,0.3)' }} />
                      <YAxis tick={{ fontSize: 9, fill: 'rgba(255,255,255,0.3)' }} />
                      <Tooltip formatter={(v: any) => [v, 'Atendimentos']} contentStyle={{ borderRadius: '12px', border: '1px solid rgba(255,255,255,0.08)', background: '#0e0e10', color: '#fff' }} />
                      <Bar dataKey="count" fill="url(#hourGlowReport)" radius={[4, 4, 0, 0]} maxBarSize={30} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Row D: Curva de Volumetria (Line) */}
            <div className="grid grid-cols-1 gap-4">
              {/* Atendimentos e Clientes (LineChart) */}
              <div className="rounded-3xl p-6 shadow-xl border backdrop-blur-md"
                style={{ background: 'rgba(15, 15, 15, 0.55)', borderColor: 'rgba(255, 255, 255, 0.08)' }}>
                <h3 className="text-xs font-bold text-white mb-4">Comparativo de Clientes vs Atendimentos</h3>
                {isLoading ? (
                  <div className="h-48 bg-zinc-900/40 rounded-2xl animate-pulse" />
                ) : byMonth.length < 2 ? (
                  <div className="h-[150px] flex items-center justify-center text-center px-6">
                    <p className="text-xs text-zinc-500">Ainda não há histórico suficiente pra comparar meses.</p>
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height={150}>
                    <LineChart data={byMonth} margin={{ top: 10, right: 0, left: -25, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.02)" />
                      <XAxis dataKey="month" tick={{ fontSize: 9, fill: 'rgba(255,255,255,0.3)' }} />
                      <YAxis tick={{ fontSize: 9, fill: 'rgba(255,255,255,0.3)' }} />
                      <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid rgba(255,255,255,0.08)', background: '#0e0e10', color: '#fff' }} />
                      <Legend iconType="circle" wrapperStyle={{ fontSize: 9, paddingTop: 5 }} />
                      <Line type="monotone" dataKey="appointments" stroke="#c9a35a" strokeWidth={3} dot={{ r: 4 }} name="Atendimentos" />
                      <Line type="monotone" dataKey="clients" stroke="#4D9EFF" strokeWidth={3} dot={{ r: 4 }} name="Clientes únicos" />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* SECÇÃO 3: RANKING DE SERVIÇOS */}
        {!isLoading && byService.length > 0 && (
          <div>
            <div className="flex items-center gap-2 mb-4 text-[#a855f7]">
              <Star size={16} />
              <h2 className="text-sm font-black uppercase tracking-wider text-white">Ranking de Serviços</h2>
            </div>

            <div className="rounded-3xl p-6 shadow-xl border backdrop-blur-md"
              style={{ background: 'rgba(15, 15, 15, 0.55)', borderColor: 'rgba(255, 255, 255, 0.08)' }}>
              <div className="space-y-4">
                {[...byService].sort((a: any, b: any) => b.revenue - a.revenue).map((s: any, index: number) => (
                  <div key={index} className="flex items-center justify-between pb-3 border-b border-zinc-900/60 last:border-0 last:pb-0">
                    <div>
                      <p className="text-xs font-black text-white">{s.service}</p>
                      <p className="text-[10px] text-zinc-500">{s.count} atendimento{s.count === 1 ? '' : 's'}</p>
                    </div>
                    <span className="text-xs font-extrabold text-[#a855f7]">R$ {Number(s.revenue).toFixed(2)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* SECÇÃO 3.5: CLIENTES DA BARBEARIA */}
        {!isLoading && topClients.length > 0 && (
          <div>
            <div className="flex items-center gap-2 mb-1 text-[#2FBF71]">
              <UserCheck size={16} />
              <h2 className="text-sm font-black uppercase tracking-wider text-white">Clientes da Barbearia</h2>
            </div>
            <p className="text-[11px] text-zinc-500 mb-4">
              A base de clientes é da barbearia, não só de um profissional — fica com você mesmo se alguém da equipe sair.
            </p>

            <div className="rounded-3xl p-6 shadow-xl border backdrop-blur-md"
              style={{ background: 'rgba(15, 15, 15, 0.55)', borderColor: 'rgba(255, 255, 255, 0.08)' }}>
              <div className="space-y-3">
                {topClients.map((c: any) => (
                  <div key={c.clientProfileId} className="rounded-2xl border border-zinc-900/60 p-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-xs font-black text-white truncate">{c.name}</p>
                          {c.appointmentCount >= 2 && (
                            <span className="text-[8px] font-black uppercase px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 flex-shrink-0">Recorrente</span>
                          )}
                          {c.couponsReceived > 0 && (
                            <span className="text-[8px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 flex-shrink-0">
                              🎁 Brinde dado{c.couponsReceived > 1 ? ` (${c.couponsReceived}x)` : ''}
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-zinc-500 mt-0.5">
                          {c.appointmentCount} atendimento{c.appointmentCount === 1 ? '' : 's'} · R$ {Number(c.totalSpent).toFixed(2)} gastos
                        </p>
                      </div>
                      <button
                        onClick={() => { setCouponPickerFor(couponPickerFor === c.clientProfileId ? null : c.clientProfileId); setConfirmSendFor(null); }}
                        className="flex-shrink-0 flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider px-3 py-2 rounded-lg transition-all"
                        style={{ background: 'rgba(201,163,90,0.15)', color: '#c9a35a', border: '1px solid rgba(201,163,90,0.3)' }}
                      >
                        <Gift size={12} /> {c.couponsReceived > 0 ? 'Enviar outro cupom' : 'Gerar cupom'}
                      </button>
                    </div>

                    <AnimatePresence>
                      {couponPickerFor === c.clientProfileId && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="overflow-hidden"
                        >
                          <div className="mt-3 pt-3 border-t border-zinc-900/60 space-y-1.5">
                            {confirmSendFor?.clientProfileId === c.clientProfileId ? (
                              <div className="rounded-lg px-3 py-2.5" style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.25)' }}>
                                <p className="text-[11px] text-amber-300 mb-2">
                                  {c.name.split(' ')[0]} já recebeu brinde antes. Enviar <strong>{confirmSendFor.couponTitle}</strong> mesmo assim?
                                </p>
                                <div className="flex gap-2">
                                  <button
                                    disabled={grantMutation.isPending}
                                    onClick={() => grantMutation.mutate({ couponId: confirmSendFor.couponId, clientUserId: confirmSendFor.clientUserId })}
                                    className="flex-1 text-[10px] font-black uppercase tracking-wider py-2 rounded-lg disabled:opacity-40"
                                    style={{ background: '#c9a35a', color: '#080808' }}
                                  >
                                    {grantMutation.isPending ? 'Enviando...' : 'Sim, enviar'}
                                  </button>
                                  <button
                                    onClick={() => setConfirmSendFor(null)}
                                    className="flex-1 text-[10px] font-black uppercase tracking-wider py-2 rounded-lg text-zinc-400"
                                    style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              </div>
                            ) : myCoupons.length === 0 ? (
                              <p className="text-[11px] text-zinc-500">Você ainda não tem cupons ativos. Crie um em Promoções → Cupons.</p>
                            ) : myCoupons.map(mc => (
                              <button
                                key={mc.id}
                                disabled={grantMutation.isPending}
                                onClick={() => handleCouponClick(c, mc.id, mc.title)}
                                className="w-full flex items-center justify-between gap-2 text-left px-3 py-2 rounded-lg text-[11px] hover:bg-white/5 transition-all disabled:opacity-40"
                                style={{ border: '1px solid rgba(255,255,255,0.06)' }}
                              >
                                <span className="flex items-center gap-1.5 text-zinc-300 truncate">
                                  <Tag size={11} className="text-[#c9a35a] flex-shrink-0" />
                                  {mc.title}
                                </span>
                                <span className="font-bold text-[#c9a35a] flex-shrink-0">Enviar</span>
                              </button>
                            ))}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* SECÇÃO 4: PLANO DE OTIMIZAÇÃO & DICAS PERSONALIZADAS */}
        {customRecommendations.length > 0 && (
          <div className="rounded-3xl p-6 shadow-xl border backdrop-blur-md"
            style={{ background: 'rgba(15, 15, 15, 0.55)', borderColor: 'rgba(255, 255, 255, 0.08)' }}>
            <div className="flex items-center gap-2 mb-4">
              <Lightbulb size={18} className="text-amber-500 animate-bounce" />
              <h2 className="text-sm font-black text-white uppercase tracking-wider">Dicas de Ação</h2>
            </div>
            <p className="text-xs text-zinc-400 mb-6 leading-relaxed">
              Com base nos dados da sua barbearia no período de {months} meses:
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {customRecommendations.map((rec, index) => (
                <div
                  key={index}
                  className="p-5 rounded-2xl border flex flex-col justify-between bg-black/35 hover:border-zinc-700 transition-all duration-300"
                  style={{ borderColor: 'rgba(255, 255, 255, 0.06)' }}
                >
                  <div>
                    <span className="text-[8px] font-black uppercase px-2 py-0.5 rounded tracking-widest w-fit" style={{ backgroundColor: `${rec.badgeColor}15`, color: rec.badgeColor, border: `1px solid ${rec.badgeColor}25` }}>
                      Dica {index + 1}
                    </span>
                    <h4 className="text-xs font-black text-white mt-2 mb-1.5">{rec.title}</h4>
                    <p className="text-[11px] text-zinc-400 leading-normal">{rec.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
