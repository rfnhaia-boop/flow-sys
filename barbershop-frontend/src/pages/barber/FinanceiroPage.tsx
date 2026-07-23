import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Loader2, TrendingUp, Wallet, Building2, Calendar, Users, HandCoins, CheckCircle2, Target } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  PieChart, Pie, Cell, ResponsiveContainer,
} from 'recharts';
import { professionalsApi, barbersApi } from '../../api/services';
import { format, startOfDay, endOfDay, startOfWeek, startOfMonth } from 'date-fns';
import toast from 'react-hot-toast';

type FilterKey = 'today' | 'week' | 'month' | 'custom';

const SPLIT_COLORS = ['#ef4444', '#2FBF71'];
const BARBER_GOAL_DEFAULT = 5000;

export function FinanceiroPage() {
  const [filter, setFilter] = useState<FilterKey>('month');
  const [customFrom, setCustomFrom] = useState(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
  const [customTo, setCustomTo] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [editingBarberGoal, setEditingBarberGoal] = useState(false);
  const [barberGoalInput, setBarberGoalInput] = useState(String(BARBER_GOAL_DEFAULT));
  const [editingProGoalFor, setEditingProGoalFor] = useState<string | null>(null);
  const [proGoalInput, setProGoalInput] = useState('');

  const now = new Date();
  const range = (() => {
    if (filter === 'today') return { from: startOfDay(now), to: endOfDay(now) };
    if (filter === 'week') return { from: startOfWeek(now, { weekStartsOn: 1 }), to: endOfDay(now) };
    if (filter === 'month') return { from: startOfMonth(now), to: endOfDay(now) };
    return { from: startOfDay(new Date(customFrom + 'T00:00:00')), to: endOfDay(new Date(customTo + 'T00:00:00')) };
  })();

  const { data: summary, isLoading } = useQuery({
    queryKey: ['financial-summary', range.from.toISOString(), range.to.toISOString()],
    queryFn: () => professionalsApi.getFinancialSummary(range.from.toISOString(), range.to.toISOString()),
  });

  const qc = useQueryClient();
  const { data: pendingSettlements } = useQuery({
    queryKey: ['pending-settlements'],
    queryFn: () => professionalsApi.getPendingSettlements(),
  });

  const settleMutation = useMutation({
    mutationFn: (professionalId: string) => professionalsApi.settle(professionalId),
    onSuccess: () => {
      toast.success('Repasse confirmado!');
      qc.invalidateQueries({ queryKey: ['pending-settlements'] });
      qc.invalidateQueries({ queryKey: ['financial-summary'] });
    },
    onError: () => toast.error('Erro ao confirmar repasse.'),
  });

  useEffect(() => {
    if (summary) {
      setBarberGoalInput(String(summary.barberMonthlyGoal > 0 ? summary.barberMonthlyGoal : BARBER_GOAL_DEFAULT));
    }
  }, [summary?.barberMonthlyGoal]);

  const saveBarberGoalMutation = useMutation({
    mutationFn: (amount: number) => barbersApi.setGoal(amount),
    onSuccess: () => {
      toast.success('Meta da barbearia atualizada!');
      qc.invalidateQueries({ queryKey: ['financial-summary'] });
    },
    onError: () => toast.error('Erro ao salvar meta.'),
  });

  const saveProGoalMutation = useMutation({
    mutationFn: ({ id, amount }: { id: string; amount: number }) => professionalsApi.setGoal(id, amount),
    onSuccess: () => {
      toast.success('Meta do profissional atualizada!');
      qc.invalidateQueries({ queryKey: ['financial-summary'] });
    },
    onError: () => toast.error('Erro ao salvar meta.'),
  });

  const filters: { key: FilterKey; label: string }[] = [
    { key: 'today', label: 'Hoje' },
    { key: 'week', label: 'Semana' },
    { key: 'month', label: 'Mês' },
    { key: 'custom', label: 'Personalizado' },
  ];

  const byDayChart = (summary?.byDay || []).map(d => ({
    ...d,
    label: format(new Date(d.date + 'T00:00:00'), 'dd/MM'),
  }));

  const splitChart = summary && (summary.totalShopAmount > 0 || summary.totalProfessionalAmount > 0)
    ? [
        { name: 'Barbearia', value: summary.totalShopAmount },
        { name: 'Profissionais', value: summary.totalProfessionalAmount },
      ]
    : [];

  const maxProfessionalRevenue = summary?.byProfessional[0]?.serviceRevenue || 1;
  const barberGoal = summary?.barberMonthlyGoal && summary.barberMonthlyGoal > 0 ? summary.barberMonthlyGoal : BARBER_GOAL_DEFAULT;
  const barberGoalProgress = Math.min(100, Math.round(((summary?.totalServiceRevenue ?? 0) / barberGoal) * 100));

  return (
    <div className="min-h-screen pt-24 pb-16 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center gap-2 mb-1">
          <Wallet size={14} style={{ color: '#4D9EFF' }} />
          <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: '#4D9EFF' }}>Financeiro</span>
        </div>
        <h1 className="text-lg font-black text-white leading-tight mb-6">Financeiro da barbearia</h1>

        {/* Filtros */}
        <div className="flex gap-2 mb-3 overflow-x-auto sm:overflow-visible -mx-4 px-4 sm:mx-0 sm:px-0">
          {filters.map(f => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className="flex-shrink-0 text-xs font-bold px-4 py-2 rounded-lg transition-all whitespace-nowrap"
              style={{
                background: filter === f.key ? '#4D9EFF' : 'rgba(255,255,255,0.06)',
                color: filter === f.key ? '#fff' : 'var(--text-muted)',
                border: '1px solid rgba(255,255,255,0.1)',
              }}
            >
              {f.label}
            </button>
          ))}
        </div>

        {filter === 'custom' && (
          <div className="flex items-center gap-2 mb-6">
            <input
              type="date"
              value={customFrom}
              onChange={e => setCustomFrom(e.target.value)}
              className="rounded-xl px-3 py-2 text-xs outline-none"
              style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', color: 'var(--text)' }}
            />
            <span className="text-xs" style={{ color: 'var(--text-faint)' }}>até</span>
            <input
              type="date"
              value={customTo}
              onChange={e => setCustomTo(e.target.value)}
              className="rounded-xl px-3 py-2 text-xs outline-none"
              style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', color: 'var(--text)' }}
            />
          </div>
        )}

        {isLoading ? (
          <div className="rounded-2xl p-10 text-center" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)' }}>
            <Loader2 className="animate-spin mx-auto" size={22} style={{ color: 'var(--text-faint)' }} />
          </div>
        ) : (
          <>
            {/* Cards de resumo */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                className="rounded-2xl p-4" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', backdropFilter: 'blur(12px)' }}>
                <TrendingUp size={16} style={{ color: '#c9a35a' }} className="mb-2" />
                <p className="text-lg font-black text-white">R$ {(summary?.totalServiceRevenue ?? 0).toFixed(2)}</p>
                <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-faint)' }}>Faturamento total</p>
              </motion.div>
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}
                className="rounded-2xl p-4" style={{ background: 'linear-gradient(135deg, rgba(47,191,113,0.15), rgba(47,191,113,0.05))', border: '1px solid rgba(47,191,113,0.25)', backdropFilter: 'blur(16px)' }}>
                <Building2 size={16} style={{ color: '#2FBF71' }} className="mb-2" />
                <p className="text-lg font-black text-white">R$ {(summary?.totalShopAmount ?? 0).toFixed(2)}</p>
                <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-faint)' }}>Parte da barbearia</p>
              </motion.div>
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
                className="rounded-2xl p-4" style={{ background: 'rgba(77,158,255,0.08)', border: '1px solid rgba(77,158,255,0.2)', backdropFilter: 'blur(16px)' }}>
                <Users size={16} style={{ color: '#4D9EFF' }} className="mb-2" />
                <p className="text-lg font-black text-white">R$ {(summary?.totalProfessionalAmount ?? 0).toFixed(2)}</p>
                <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-faint)' }}>Parte dos profissionais</p>
              </motion.div>
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}
                className="rounded-2xl p-4" style={{ background: 'rgba(201,163,90,0.08)', border: '1px solid rgba(201,163,90,0.25)', backdropFilter: 'blur(16px)' }}>
                <div className="flex items-center justify-between mb-2">
                  <Target size={16} style={{ color: '#c9a35a' }} />
                  <button
                    onClick={() => {
                      if (editingBarberGoal) {
                        const val = Number(barberGoalInput) || BARBER_GOAL_DEFAULT;
                        saveBarberGoalMutation.mutate(val);
                        setEditingBarberGoal(false);
                      } else {
                        setEditingBarberGoal(true);
                      }
                    }}
                    className="text-[9px] font-bold hover:underline"
                    style={{ color: '#c9a35a' }}
                  >
                    {editingBarberGoal ? 'Salvar' : 'Ajustar'}
                  </button>
                </div>
                {editingBarberGoal ? (
                  <input
                    type="number"
                    value={barberGoalInput}
                    onChange={e => setBarberGoalInput(e.target.value)}
                    className="bg-zinc-900 border border-zinc-700 text-white rounded-lg px-2 py-1 text-sm font-black w-24 focus:outline-none focus:border-[#c9a35a]"
                    autoFocus
                  />
                ) : (
                  <p className="text-lg font-black text-white">
                    {barberGoalProgress}% <span className="text-[10px] font-semibold" style={{ color: 'var(--text-faint)' }}>/ R$ {barberGoal.toFixed(0)}</span>
                  </p>
                )}
                <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-faint)' }}>Meta da barbearia</p>
              </motion.div>
            </div>

            {/* Gráficos */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
              <div className="lg:col-span-2 rounded-2xl p-5" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', backdropFilter: 'blur(12px)' }}>
                <h2 className="text-sm font-bold text-white mb-4">Faturamento por dia</h2>
                {byDayChart.length === 0 ? (
                  <div className="text-center py-12" style={{ color: 'var(--text-faint)' }}>
                    <TrendingUp size={24} className="mx-auto mb-2 opacity-40" />
                    <p className="text-xs">Sem atendimentos concluídos nesse período.</p>
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={byDayChart} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'rgba(255,255,255,0.4)' }} />
                      <YAxis tick={{ fontSize: 11, fill: 'rgba(255,255,255,0.4)' }} tickFormatter={v => `R$${v}`} />
                      <Tooltip
                        formatter={(v: number, name: string) => [`R$ ${Number(v).toFixed(2)}`, name === 'shopAmount' ? 'Barbearia' : 'Profissionais']}
                        labelFormatter={l => `Dia ${l}`}
                        contentStyle={{ borderRadius: '12px', border: '1px solid rgba(255,255,255,0.1)', background: '#18181b', color: '#fff' }}
                      />
                      <Bar dataKey="shopAmount" stackId="a" fill="#2FBF71" radius={[0, 0, 0, 0]} />
                      <Bar dataKey="professionalAmount" stackId="a" fill="#4D9EFF" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>

              <div className="rounded-2xl p-5" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', backdropFilter: 'blur(12px)' }}>
                <h2 className="text-sm font-bold text-white mb-4">Barbearia vs Profissionais</h2>
                {splitChart.length === 0 ? (
                  <div className="text-center py-12" style={{ color: 'var(--text-faint)' }}>
                    <p className="text-xs">Sem dados ainda.</p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-3">
                    <ResponsiveContainer width="100%" height={140}>
                      <PieChart>
                        <Pie data={splitChart} dataKey="value" cx="50%" cy="50%" innerRadius={40} outerRadius={62}>
                          {splitChart.map((_, i) => <Cell key={i} fill={SPLIT_COLORS[i % SPLIT_COLORS.length]} />)}
                        </Pie>
                        <Tooltip formatter={(v: number) => `R$ ${Number(v).toFixed(2)}`} contentStyle={{ borderRadius: '12px', border: '1px solid rgba(255,255,255,0.1)', background: '#18181b', color: '#fff' }} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="space-y-1.5 w-full">
                      {splitChart.map((s, i) => (
                        <div key={s.name} className="flex items-center justify-between text-xs">
                          <span className="flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
                            <span className="w-2 h-2 rounded-full" style={{ background: SPLIT_COLORS[i % SPLIT_COLORS.length] }} />
                            {s.name}
                          </span>
                          <span className="font-bold text-white">R$ {s.value.toFixed(2)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Ranking por profissional */}
            <div className="rounded-2xl p-5" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', backdropFilter: 'blur(12px)' }}>
              <div className="flex items-center gap-2 mb-4">
                <Users size={14} style={{ color: '#4D9EFF' }} />
                <h2 className="text-sm font-bold text-white">Financeiro por profissional</h2>
              </div>
              {!summary?.byProfessional.length ? (
                <div className="text-center py-8 flex flex-col items-center gap-2" style={{ color: 'var(--text-faint)' }}>
                  <Calendar size={18} />
                  <p className="text-xs">Nenhum atendimento concluído com profissional nesse período.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {summary.byProfessional.map((p, i) => {
                    const goal = p.monthlyGoal > 0 ? p.monthlyGoal : BARBER_GOAL_DEFAULT;
                    const goalProgress = Math.min(100, Math.round((p.serviceRevenue / goal) * 100));
                    const isEditing = editingProGoalFor === p.professionalId;
                    return (
                      <div key={p.professionalId}>
                        <div className="flex items-center gap-3 mb-1.5">
                          <span className="text-xs font-black w-4 flex-shrink-0" style={{ color: 'var(--text-faint)' }}>{i + 1}</span>
                          <span className="text-sm font-bold text-white flex-1 truncate">{p.professionalName}</span>
                          <span className="text-[10px] flex-shrink-0" style={{ color: 'var(--text-faint)' }}>{p.count} atend.</span>
                        </div>
                        <div className="h-2 rounded-full overflow-hidden mb-2" style={{ background: 'rgba(255,255,255,0.06)' }}>
                          <div className="h-full rounded-full" style={{ width: `${(p.serviceRevenue / maxProfessionalRevenue) * 100}%`, background: '#4D9EFF' }} />
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                          <div>
                            <span style={{ color: 'var(--text-faint)' }}>Total vendido</span>
                            <p className="font-bold text-white">R$ {p.serviceRevenue.toFixed(2)}</p>
                          </div>
                          <div>
                            <span style={{ color: 'var(--text-faint)' }}>Parte da barbearia</span>
                            <p className="font-bold" style={{ color: '#2FBF71' }}>R$ {p.shopAmount.toFixed(2)}</p>
                          </div>
                          <div>
                            <span style={{ color: 'var(--text-faint)' }}>Parte do profissional</span>
                            <p className="font-bold" style={{ color: '#4D9EFF' }}>R$ {p.professionalAmount.toFixed(2)}</p>
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span style={{ color: 'var(--text-faint)' }}>Meta ({goalProgress}%)</span>
                              <button
                                onClick={() => {
                                  if (isEditing) {
                                    const val = Number(proGoalInput) || BARBER_GOAL_DEFAULT;
                                    saveProGoalMutation.mutate({ id: p.professionalId, amount: val });
                                    setEditingProGoalFor(null);
                                  } else {
                                    setProGoalInput(String(goal));
                                    setEditingProGoalFor(p.professionalId);
                                  }
                                }}
                                className="text-[9px] font-bold hover:underline flex-shrink-0"
                                style={{ color: '#c9a35a' }}
                              >
                                {isEditing ? 'Salvar' : 'Ajustar'}
                              </button>
                            </div>
                            {isEditing ? (
                              <input
                                type="number"
                                value={proGoalInput}
                                onChange={e => setProGoalInput(e.target.value)}
                                className="bg-zinc-900 border border-zinc-700 text-white rounded-lg px-2 py-0.5 text-xs font-bold w-20 focus:outline-none focus:border-[#c9a35a] mt-0.5"
                                autoFocus
                              />
                            ) : (
                              <p className="font-bold" style={{ color: '#c9a35a' }}>R$ {goal.toFixed(0)}</p>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Fechamento de período / repasses pendentes */}
            <div className="rounded-2xl p-5 mt-4" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', backdropFilter: 'blur(12px)' }}>
              <div className="flex items-center gap-2 mb-1">
                <HandCoins size={14} style={{ color: '#c9a35a' }} />
                <h2 className="text-sm font-bold text-white">Fechamento de período</h2>
              </div>
              <p className="text-[11px] mb-4" style={{ color: 'var(--text-faint)' }}>
                Saldo de repasse acumulado (todos os atendimentos concluídos ainda não acertados, independente do filtro acima).
              </p>
              {!pendingSettlements?.length ? (
                <div className="text-center py-8 flex flex-col items-center gap-2" style={{ color: 'var(--text-faint)' }}>
                  <CheckCircle2 size={18} style={{ color: '#2FBF71' }} />
                  <p className="text-xs">Tudo acertado — sem repasses pendentes.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {pendingSettlements.map(p => {
                    const owesShop = p.netAmount < 0;
                    return (
                      <div key={p.professionalId} className="flex items-center gap-3 rounded-xl p-3" style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-white truncate">{p.professionalName}</p>
                          <p className="text-[10px]" style={{ color: 'var(--text-faint)' }}>
                            {owesShop ? 'Profissional deve repassar pra barbearia' : 'Barbearia deve repassar pro profissional'} · {p.count} atend.
                          </p>
                        </div>
                        <p className="text-sm font-black flex-shrink-0" style={{ color: owesShop ? '#ef4444' : '#2FBF71' }}>
                          R$ {Math.abs(p.netAmount).toFixed(2)}
                        </p>
                        <button
                          disabled={settleMutation.isPending}
                          onClick={() => settleMutation.mutate(p.professionalId)}
                          className="flex-shrink-0 text-[10px] font-black uppercase tracking-wider px-3 py-2 rounded-lg transition-all disabled:opacity-40"
                          style={{ background: 'rgba(47,191,113,0.15)', color: '#2FBF71', border: '1px solid rgba(47,191,113,0.3)' }}
                        >
                          Marcar repassado
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
