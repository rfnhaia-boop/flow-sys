import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Repeat, Plus, AlertCircle, Check, Clock, X } from 'lucide-react';
import { loyaltyApi } from '../../api/services';
import type { LoyaltyPlan, UpsertLoyaltyPlanInput } from '../../api/services';
import { api } from '../../api/client';
import { getErrorMessage } from '../../api/client';
import toast from 'react-hot-toast';

const STATUS_LABEL: Record<string, string> = {
  PendingPayment: 'Aguardando pagamento',
  Active: 'Ativa',
  Cancelled: 'Cancelada',
  Expired: 'Expirada',
};

export function LoyaltyPlansTab() {
  const qc = useQueryClient();

  const { data: plans } = useQuery({ queryKey: ['loyalty-my-plans'], queryFn: () => loyaltyApi.getMyPlans() });
  const { data: subscriptions } = useQuery({ queryKey: ['loyalty-barber-subscriptions'], queryFn: () => loyaltyApi.getBarberSubscriptions() });
  const { data: myProfile } = useQuery({ queryKey: ['my-barber-profile-loyalty'], queryFn: () => api.get('/barbers/me').then(r => r.data) });
  const myServices: { id: string; name: string }[] = myProfile?.services || [];

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [monthlyPrice, setMonthlyPrice] = useState('');
  const [cutsMode, setCutsMode] = useState<'unlimited' | 'limited'>('limited');
  const [cutsPerMonth, setCutsPerMonth] = useState('4');
  const [eligibleServiceIds, setEligibleServiceIds] = useState<string[]>([]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setDescription('');
    setMonthlyPrice('');
    setCutsMode('limited');
    setCutsPerMonth('4');
    setEligibleServiceIds([]);
  };

  const upsertMutation = useMutation({
    mutationFn: (data: UpsertLoyaltyPlanInput) => editingId ? loyaltyApi.updatePlan(editingId, data) : loyaltyApi.createPlan(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['loyalty-my-plans'] });
      toast.success(editingId ? 'Plano atualizado!' : 'Plano criado!');
      resetForm();
    },
    onError: (err: unknown) => toast.error(getErrorMessage(err, 'Erro ao salvar plano.')),
  });

  const confirmPaymentMutation = useMutation({
    mutationFn: (id: string) => loyaltyApi.confirmPayment(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['loyalty-barber-subscriptions'] });
      toast.success('Pagamento confirmado — assinatura ativada.');
    },
    onError: (err: unknown) => toast.error(getErrorMessage(err, 'Erro ao confirmar pagamento.')),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => loyaltyApi.cancelSubscription(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['loyalty-barber-subscriptions'] });
      toast.success('Assinatura cancelada.');
    },
    onError: (err: unknown) => toast.error(getErrorMessage(err, 'Erro ao cancelar assinatura.')),
  });

  const startEdit = (p: LoyaltyPlan) => {
    setEditingId(p.id);
    setName(p.name);
    setDescription(p.description || '');
    setMonthlyPrice(String(p.monthlyPrice));
    setCutsMode(p.cutsPerMonth == null ? 'unlimited' : 'limited');
    setCutsPerMonth(p.cutsPerMonth != null ? String(p.cutsPerMonth) : '4');
    setEligibleServiceIds(p.eligibleServiceIds);
  };

  const toggleService = (id: string) => {
    setEligibleServiceIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !monthlyPrice || eligibleServiceIds.length === 0) {
      toast.error('Preencha nome, mensalidade e ao menos um serviço elegível.');
      return;
    }
    upsertMutation.mutate({
      name: name.trim(),
      description: description.trim() || null,
      monthlyPrice: parseFloat(monthlyPrice),
      cutsPerMonth: cutsMode === 'unlimited' ? null : parseInt(cutsPerMonth) || 1,
      isActive: true,
      eligibleServiceIds,
    });
  };

  const pendingSubs = (subscriptions || []).filter(s => s.status === 'PendingPayment');
  const activeSubs = (subscriptions || []).filter(s => s.status === 'Active');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      {/* COLUNA ESQUERDA: Form */}
      <div className="lg:col-span-5 bg-zinc-900/40 border border-zinc-800/80 rounded-3xl p-6 backdrop-blur-md relative z-10">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-md font-bold text-zinc-200 flex items-center gap-2">
            <Plus size={16} className="text-[#ff6b00]" /> {editingId ? 'Editar Plano' : 'Novo Plano de Fidelidade'}
          </h2>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-[10px] text-zinc-500 hover:text-white uppercase font-bold">Cancelar edição</button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-[10px] text-zinc-400 font-extrabold uppercase tracking-wider mb-2">Nome do Plano</label>
            <input
              value={name} onChange={e => setName(e.target.value)}
              placeholder="Ex: Cortes Ilimitados, Plano 2x no mês"
              className="w-full bg-zinc-950/80 border border-zinc-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#ff6b00] transition-colors"
            />
          </div>

          <div>
            <label className="block text-[10px] text-zinc-400 font-extrabold uppercase tracking-wider mb-2">Descrição (opcional)</label>
            <input
              value={description} onChange={e => setDescription(e.target.value)}
              placeholder="Ex: Corte quantas vezes quiser no mês"
              className="w-full bg-zinc-950/80 border border-zinc-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#ff6b00] transition-colors"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] text-zinc-400 font-extrabold uppercase tracking-wider mb-2">Mensalidade (R$)</label>
              <input
                type="number" min="0" step="0.01" value={monthlyPrice} onChange={e => setMonthlyPrice(e.target.value)}
                placeholder="99.90"
                className="w-full bg-zinc-950/80 border border-zinc-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#ff6b00] transition-colors"
              />
            </div>
            <div>
              <label className="block text-[10px] text-zinc-400 font-extrabold uppercase tracking-wider mb-2">Cortes por mês</label>
              <div className="flex gap-2">
                <button type="button" onClick={() => setCutsMode('limited')}
                  className="flex-1 px-2 py-3 rounded-xl text-xs font-bold transition-all"
                  style={{ background: cutsMode === 'limited' ? 'rgba(255,107,0,0.15)' : 'rgba(255,255,255,0.04)', border: `1px solid ${cutsMode === 'limited' ? 'rgba(255,107,0,0.4)' : 'rgba(255,255,255,0.08)'}`, color: cutsMode === 'limited' ? '#ff6b00' : '#a1a1aa' }}
                >Limitado</button>
                <button type="button" onClick={() => setCutsMode('unlimited')}
                  className="flex-1 px-2 py-3 rounded-xl text-xs font-bold transition-all"
                  style={{ background: cutsMode === 'unlimited' ? 'rgba(255,107,0,0.15)' : 'rgba(255,255,255,0.04)', border: `1px solid ${cutsMode === 'unlimited' ? 'rgba(255,107,0,0.4)' : 'rgba(255,255,255,0.08)'}`, color: cutsMode === 'unlimited' ? '#ff6b00' : '#a1a1aa' }}
                >Ilimitado</button>
              </div>
            </div>
          </div>

          {cutsMode === 'limited' && (
            <div>
              <label className="block text-[10px] text-zinc-400 font-extrabold uppercase tracking-wider mb-2">Quantos cortes por mês</label>
              <input
                type="number" min="1" value={cutsPerMonth} onChange={e => setCutsPerMonth(e.target.value)}
                className="w-full bg-zinc-950/80 border border-zinc-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#ff6b00] transition-colors"
              />
              <p className="text-[10px] text-zinc-500 mt-1">Ex: 1 = plano mensal, 2 = a cada quinze dias</p>
            </div>
          )}

          <div>
            <label className="block text-[10px] text-zinc-400 font-extrabold uppercase tracking-wider mb-2">Serviços cobertos pelo plano</label>
            <div className="flex flex-wrap gap-2">
              {myServices.length === 0 && <p className="text-xs text-zinc-500">Cadastre serviços primeiro.</p>}
              {myServices.map(s => (
                <button
                  key={s.id} type="button" onClick={() => toggleService(s.id)}
                  className="px-3 py-2 rounded-xl text-xs font-semibold transition-all"
                  style={{
                    background: eligibleServiceIds.includes(s.id) ? 'rgba(255,107,0,0.15)' : 'rgba(255,255,255,0.04)',
                    border: `1px solid ${eligibleServiceIds.includes(s.id) ? 'rgba(255,107,0,0.4)' : 'rgba(255,255,255,0.08)'}`,
                    color: eligibleServiceIds.includes(s.id) ? '#ff6b00' : '#d4d4d8',
                  }}
                >
                  {s.name}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={upsertMutation.isPending}
            className="relative w-full mt-4 group overflow-hidden rounded-2xl cursor-pointer disabled:opacity-50"
          >
            <div className="absolute inset-0 bg-gradient-to-r from-[#ff6b00] to-[#ff4500] group-hover:scale-105 transition-transform duration-500" />
            <div className="relative flex items-center justify-center gap-2 px-6 py-4 bg-black/10 backdrop-blur-sm border border-white/20 rounded-2xl text-white font-black uppercase tracking-widest text-sm shadow-[0_0_30px_rgba(255,107,0,0.5)]">
              {upsertMutation.isPending ? 'Salvando...' : editingId ? 'Salvar Alterações' : 'Criar Plano'}
            </div>
          </button>
        </form>
      </div>

      {/* COLUNA DIREITA: Listas */}
      <div className="lg:col-span-7 space-y-6">
        <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-3xl p-6 backdrop-blur-md">
          <h3 className="text-xs text-zinc-400 font-extrabold uppercase tracking-widest mb-4">Seus Planos ({(plans || []).length})</h3>
          {(!plans || plans.length === 0) ? (
            <div className="text-center py-8 text-zinc-500 flex flex-col items-center justify-center gap-2">
              <AlertCircle size={28} className="opacity-40" />
              <p className="text-xs font-semibold">Nenhum plano de fidelidade criado ainda.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {plans.map(p => (
                <div key={p.id} className="rounded-2xl border p-4 relative" style={{ background: '#111112', borderColor: p.isActive ? 'rgba(255,107,0,0.35)' : 'rgba(255,255,255,0.08)' }}>
                  <div className="flex items-start justify-between mb-1">
                    <h4 className="text-sm font-black text-white">{p.name}</h4>
                    {!p.isActive && <span className="text-[9px] uppercase font-bold text-zinc-500">Inativo</span>}
                  </div>
                  <p className="text-lg font-black text-[#ff6b00]">R$ {p.monthlyPrice.toFixed(2)}<span className="text-[10px] text-zinc-500 font-semibold">/mês</span></p>
                  <p className="text-[11px] text-zinc-400 mt-1">{p.cutsPerMonth == null ? 'Cortes ilimitados' : `${p.cutsPerMonth} corte(s)/mês`}</p>
                  <p className="text-[10px] text-zinc-500 mt-1 line-clamp-1">{p.eligibleServiceNames.join(', ')}</p>
                  <button onClick={() => startEdit(p)} className="mt-3 text-[10px] font-bold uppercase text-zinc-400 hover:text-[#ff6b00]">Editar</button>
                </div>
              ))}
            </div>
          )}
        </div>

        {pendingSubs.length > 0 && (
          <div className="bg-zinc-900/40 border border-yellow-700/30 rounded-3xl p-6 backdrop-blur-md">
            <h3 className="text-xs text-yellow-400 font-extrabold uppercase tracking-widest mb-4 flex items-center gap-2">
              <Clock size={14} /> Aguardando confirmação de pagamento ({pendingSubs.length})
            </h3>
            <div className="space-y-2">
              {pendingSubs.map(s => (
                <div key={s.id} className="flex items-center justify-between p-3 rounded-xl" style={{ background: 'rgba(255,255,255,0.04)' }}>
                  <div>
                    <p className="text-sm font-bold text-white">{s.clientName}</p>
                    <p className="text-[10px] text-zinc-500">{s.loyaltyPlanName} — R$ {s.monthlyPrice.toFixed(2)}/mês</p>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => confirmPaymentMutation.mutate(s.id)} className="px-3 py-2 rounded-lg text-[10px] font-black uppercase flex items-center gap-1" style={{ background: 'rgba(34,197,94,0.15)', color: '#4ade80', border: '1px solid rgba(34,197,94,0.3)' }}>
                      <Check size={12} /> Confirmar Pix/Dinheiro
                    </button>
                    <button onClick={() => cancelMutation.mutate(s.id)} className="px-3 py-2 rounded-lg text-[10px] font-black uppercase" style={{ background: 'rgba(239,68,68,0.1)', color: '#f87171' }}>
                      <X size={12} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-3xl p-6 backdrop-blur-md">
          <h3 className="text-xs text-zinc-400 font-extrabold uppercase tracking-widest mb-4 flex items-center gap-2">
            <Repeat size={14} className="text-[#ff6b00]" /> Assinantes Ativos ({activeSubs.length})
          </h3>
          {activeSubs.length === 0 ? (
            <p className="text-xs text-zinc-500 text-center py-4">Nenhum assinante ativo ainda.</p>
          ) : (
            <div className="space-y-2">
              {activeSubs.map(s => (
                <div key={s.id} className="flex items-center justify-between p-3 rounded-xl" style={{ background: 'rgba(255,255,255,0.04)' }}>
                  <div>
                    <p className="text-sm font-bold text-white">{s.clientName}</p>
                    <p className="text-[10px] text-zinc-500">{s.loyaltyPlanName} — {STATUS_LABEL[s.status]}</p>
                  </div>
                  <p className="text-[11px] text-zinc-400">
                    {s.cutsPerMonth == null ? `${s.cutsUsedThisPeriod} usados` : `${s.cutsUsedThisPeriod}/${s.cutsPerMonth} usados`}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
