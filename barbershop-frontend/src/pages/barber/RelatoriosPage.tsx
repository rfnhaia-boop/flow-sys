import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  PieChart, Pie, Cell, ResponsiveContainer, LineChart, Line, Legend
} from 'recharts';
import { DollarSign, Users, Calendar, TrendingUp, Scissors } from 'lucide-react';

const COLORS = ['#f59e0b', '#3b82f6', '#10b981', '#8b5cf6', '#ef4444', '#f97316', '#06b6d4', '#84cc16'];

const WEEKDAY_PT: Record<string, string> = {
  Sunday: 'Dom', Monday: 'Seg', Tuesday: 'Ter',
  Wednesday: 'Qua', Thursday: 'Qui', Friday: 'Sex', Saturday: 'Sáb'
};

export function RelatoriosPage() {
  const [months, setMonths] = useState(6);

  const { data, isLoading } = useQuery({
    queryKey: ['reports', months],
    queryFn: () => api.get(`/reports/revenue?months=${months}`).then(r => r.data),
  });

  const summary = data?.summary;
  const byMonth = data?.byMonth ?? [];
  const byService = data?.byService ?? [];
  const byWeekday = data?.byWeekday?.map((d: any) => ({ ...d, day: WEEKDAY_PT[d.day] ?? d.day })) ?? [];

  const cards = [
    { label: 'Receita total', value: `R$ ${Number(summary?.totalRevenue ?? 0).toFixed(2)}`, icon: DollarSign, color: 'text-green-500', bg: 'bg-green-50 dark:bg-green-900/20' },
    { label: 'Atendimentos', value: summary?.totalAppointments ?? 0, icon: Calendar, color: 'text-blue-500', bg: 'bg-blue-50 dark:bg-blue-900/20' },
    { label: 'Clientes únicos', value: summary?.totalClients ?? 0, icon: Users, color: 'text-purple-500', bg: 'bg-purple-50 dark:bg-purple-900/20' },
    { label: 'Ticket médio', value: `R$ ${Number(summary?.avgTicket ?? 0).toFixed(2)}`, icon: TrendingUp, color: 'text-amber-500', bg: 'bg-amber-50 dark:bg-amber-900/20' },
  ];

  return (
    <div className="min-h-screen">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">

        {/* Header */}
        <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
          <div>
            <h1 className="text-3xl font-extrabold text-gray-900 dark:text-white">Relatórios</h1>
            <p className="text-gray-500 dark:text-gray-400 text-sm">Análise do seu desempenho financeiro</p>
          </div>
          <select
            value={months}
            onChange={e => setMonths(Number(e.target.value))}
            className="px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white/80 dark:bg-gray-800/80 text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
          >
            <option value={3}>Últimos 3 meses</option>
            <option value={6}>Últimos 6 meses</option>
            <option value={12}>Último ano</option>
          </select>
        </div>

        {/* Cards resumo */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {cards.map(c => (
            <div key={c.label} className="bg-white/80 dark:bg-gray-800/80 backdrop-blur rounded-2xl p-5 border border-gray-100 dark:border-gray-700 shadow-sm">
              <div className={`inline-flex p-2.5 rounded-xl ${c.bg} mb-3`}>
                <c.icon className={`w-5 h-5 ${c.color}`} />
              </div>
              {isLoading ? <div className="h-7 w-20 bg-gray-200 dark:bg-gray-700 rounded animate-pulse mb-1" /> :
                <p className="text-2xl font-extrabold text-gray-900 dark:text-white">{c.value}</p>}
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{c.label}</p>
            </div>
          ))}
        </div>

        {/* Receita por mês */}
        <div className="bg-white/80 dark:bg-gray-800/80 backdrop-blur rounded-3xl p-6 border border-gray-100 dark:border-gray-700 shadow-sm mb-5">
          <h2 className="font-bold text-gray-900 dark:text-white mb-5">Receita por mês</h2>
          {isLoading ? <div className="h-56 bg-gray-100 dark:bg-gray-700 rounded-xl animate-pulse" /> :
            byMonth.length === 0 ? (
              <div className="text-center py-10 text-gray-400">
                <TrendingUp className="w-10 h-10 mx-auto mb-2 opacity-30" />
                <p className="text-sm">Nenhum atendimento concluído ainda</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={byMonth} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#9ca3af' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#9ca3af' }} tickFormatter={v => `R$${v}`} />
                  <Tooltip
                    formatter={(v: any) => [`R$ ${Number(v).toFixed(2)}`, 'Receita']}
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}
                  />
                  <Bar dataKey="revenue" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )
          }
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-5">
          {/* Serviços mais populares */}
          <div className="bg-white/80 dark:bg-gray-800/80 backdrop-blur rounded-3xl p-6 border border-gray-100 dark:border-gray-700 shadow-sm">
            <h2 className="font-bold text-gray-900 dark:text-white mb-5">Serviços mais realizados</h2>
            {isLoading ? <div className="h-48 bg-gray-100 dark:bg-gray-700 rounded-xl animate-pulse" /> :
              byService.length === 0 ? (
                <div className="text-center py-8 text-gray-400 text-sm">Sem dados ainda</div>
              ) : (
                <div className="flex flex-col lg:flex-row items-center gap-4">
                  <ResponsiveContainer width={160} height={160}>
                    <PieChart>
                      <Pie data={byService} dataKey="revenue" cx="50%" cy="50%" outerRadius={72} innerRadius={42}>
                        {byService.map((_: any, i: number) => (
                          <Cell key={i} fill={COLORS[i % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v: any) => `R$ ${Number(v).toFixed(2)}`} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="flex-1 space-y-2">
                    {byService.map((s: any, i: number) => (
                      <div key={i} className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: COLORS[i % COLORS.length] }} />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-700 dark:text-gray-300 truncate">{s.service}</p>
                          <p className="text-xs text-gray-400">{s.count}x · R$ {Number(s.revenue).toFixed(2)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )
            }
          </div>

          {/* Dias mais movimentados */}
          <div className="bg-white/80 dark:bg-gray-800/80 backdrop-blur rounded-3xl p-6 border border-gray-100 dark:border-gray-700 shadow-sm">
            <h2 className="font-bold text-gray-900 dark:text-white mb-5">Dias mais movimentados</h2>
            {isLoading ? <div className="h-48 bg-gray-100 dark:bg-gray-700 rounded-xl animate-pulse" /> :
              byWeekday.length === 0 ? (
                <div className="text-center py-8 text-gray-400 text-sm">Sem dados ainda</div>
              ) : (
                <ResponsiveContainer width="100%" height={180}>
                  <BarChart data={byWeekday}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                    <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#9ca3af' }} />
                    <YAxis tick={{ fontSize: 12, fill: '#9ca3af' }} />
                    <Tooltip
                      formatter={(v: any) => [v, 'Atendimentos']}
                      contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}
                    />
                    <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )
            }
          </div>
        </div>

        {/* Atendimentos ao longo do tempo */}
        <div className="bg-white/80 dark:bg-gray-800/80 backdrop-blur rounded-3xl p-6 border border-gray-100 dark:border-gray-700 shadow-sm">
          <h2 className="font-bold text-gray-900 dark:text-white mb-5">Atendimentos e clientes por mês</h2>
          {isLoading ? <div className="h-48 bg-gray-100 dark:bg-gray-700 rounded-xl animate-pulse" /> :
            byMonth.length === 0 ? (
              <div className="text-center py-8 text-gray-400 text-sm">Sem dados ainda</div>
            ) : (
              <ResponsiveContainer width="100%" height={180}>
                <LineChart data={byMonth}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#9ca3af' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#9ca3af' }} />
                  <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }} />
                  <Legend />
                  <Line type="monotone" dataKey="appointments" stroke="#f59e0b" strokeWidth={2} dot={{ r: 4 }} name="Atendimentos" />
                  <Line type="monotone" dataKey="clients" stroke="#3b82f6" strokeWidth={2} dot={{ r: 4 }} name="Clientes únicos" />
                </LineChart>
              </ResponsiveContainer>
            )
          }
        </div>
      </div>
    </div>
  );
}
