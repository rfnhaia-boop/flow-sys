import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../contexts/AuthContext';
import { Check, Zap, Crown, QrCode, CreditCard, CheckCircle, X } from 'lucide-react';
import { Button } from '../components/ui/Button';
import toast from 'react-hot-toast';

type PayModal = { open: boolean; method: 'pix' | 'card' };

export function PlanosPage() {
  const { user, isBarber } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [payModal, setPayModal] = useState<PayModal>({ open: false, method: 'pix' });
  const [cardData, setCardData] = useState({ number: '', holder: '', expiry: '', cvv: '' });

  const { data: plans = [] } = useQuery({
    queryKey: ['plans'],
    queryFn: () => api.get('/plans').then(r => r.data),
  });

  const { data: status } = useQuery({
    queryKey: ['subscription-status'],
    queryFn: () => api.get('/subscriptions/status').then(r => r.data),
    enabled: !!user && isBarber,
  });

  const subscribeMutation = useMutation({
    mutationFn: (paymentMethod: string) => api.post('/subscriptions/subscribe', { paymentMethod }),
    onSuccess: () => {
      toast.success('Assinatura ativada! Bem-vindo ao plano Pro 🎉');
      setPayModal({ open: false, method: 'pix' });
      qc.invalidateQueries({ queryKey: ['subscription-status'] });
    },
    onError: () => toast.error('Erro ao processar assinatura.'),
  });

  const isActive = status?.isActive;
  const daysRemaining = status?.daysRemaining ?? 0;
  const expiresAt = status?.expiresAt ? new Date(status.expiresAt).toLocaleDateString('pt-BR') : null;

  return (
    <div className="min-h-screen">
      {/* Hero */}
      <div className="py-16 px-4 text-center" style={{ background: 'rgba(12,11,9,0.65)', borderBottom: '1px solid var(--line)' }}>
        <div className="ornament justify-center mb-5" style={{ maxWidth: 160, margin: '0 auto 20px' }}>
          <div className="line" /><Zap size={13} style={{ color: 'var(--gold)', flexShrink: 0 }} /><div className="line" />
        </div>
        <h1 className="serif font-semibold mb-4" style={{ fontSize: 'clamp(2rem,4vw,3rem)', color: 'var(--text)', fontFamily: 'var(--font-display)', lineHeight: 1.15 }}>
          Leve sua barbearia<br /><em style={{ color: 'var(--gold)' }}>ao próximo nível</em>
        </h1>
        <p className="text-sm max-w-xl mx-auto" style={{ color: 'var(--text-faint)' }}>
          Ferramentas profissionais de agendamento, relatórios e muito mais. Cancele quando quiser.
        </p>

        {/* Status atual */}
        {isBarber && status && (
          <div className={`inline-flex items-center gap-3 mt-6 px-5 py-3 rounded-2xl text-sm font-medium ${isActive ? 'bg-green-500/20 text-green-400 border border-green-500/30' : 'bg-red-500/20 text-red-400 border border-red-500/30'}`}>
            {isActive ? <CheckCircle size={16} /> : <X size={16} />}
            {isActive
              ? `Plano Pro ativo · ${daysRemaining} dias restantes · Vence em ${expiresAt}`
              : 'Sem assinatura ativa · Recursos limitados'}
          </div>
        )}
      </div>

      <div className="max-w-4xl mx-auto px-4 py-12">
        {/* Cards de planos */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
          {plans.map((plan: any) => {
            const isPro = plan.id === 'pro';
            return (
              <div key={plan.id} className={`relative rounded-3xl p-8 border-2 ${isPro ? 'border-amber-500 bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20' : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800'}`}>
                {isPro && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-amber-500 text-white text-xs font-bold px-4 py-1 rounded-full flex items-center gap-1">
                    <Crown size={12} /> Recomendado
                  </div>
                )}
                <div className="mb-6">
                  <p className="text-sm font-semibold text-gray-500 dark:text-gray-400 mb-1">{plan.description}</p>
                  <h2 className="text-2xl font-extrabold text-gray-900 dark:text-white">{plan.name}</h2>
                  <div className="mt-3 flex items-end gap-1">
                    {plan.price === 0 ? (
                      <span className="text-4xl font-extrabold text-gray-900 dark:text-white">Grátis</span>
                    ) : (
                      <>
                        <span className="text-xl text-gray-400 font-medium self-start mt-2">R$</span>
                        <span className="text-5xl font-extrabold text-gray-900 dark:text-white">{plan.price}</span>
                        <span className="text-gray-400 mb-1">/mês</span>
                      </>
                    )}
                  </div>
                </div>

                <ul className="space-y-3 mb-8">
                  {plan.features.map((f: string) => (
                    <li key={f} className="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300">
                      <Check size={16} className={`flex-shrink-0 mt-0.5 ${isPro ? 'text-amber-500' : 'text-green-500'}`} />
                      {f}
                    </li>
                  ))}
                  {plan.limitations.map((l: string) => (
                    <li key={l} className="flex items-start gap-2 text-sm text-gray-400">
                      <X size={16} className="flex-shrink-0 mt-0.5 text-gray-300" />
                      <span className="line-through">{l}</span>
                    </li>
                  ))}
                </ul>

                {isPro ? (
                  isBarber ? (
                    isActive ? (
                      <button onClick={() => setPayModal({ open: true, method: 'pix' })}
                        className="w-full bg-amber-500 hover:bg-amber-600 text-white font-bold py-3 rounded-xl transition-colors">
                        Renovar assinatura
                      </button>
                    ) : (
                      <button onClick={() => setPayModal({ open: true, method: 'pix' })}
                        className="w-full bg-amber-500 hover:bg-amber-600 text-white font-bold py-3 rounded-xl transition-colors shadow-lg">
                        {plan.cta}
                      </button>
                    )
                  ) : user ? (
                    <p className="text-center text-sm text-gray-400">Disponível apenas para barbeiros</p>
                  ) : (
                    <button onClick={() => navigate('/register/barber')}
                      className="w-full bg-amber-500 hover:bg-amber-600 text-white font-bold py-3 rounded-xl transition-colors">
                      Cadastrar como barbeiro
                    </button>
                  )
                ) : (
                  <button onClick={() => navigate(user ? '/' : '/register')}
                    className="w-full border-2 border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 font-bold py-3 rounded-xl hover:border-gray-400 transition-colors">
                    {plan.cta}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* FAQ */}
        <div className="bg-white dark:bg-gray-800 rounded-3xl p-8 border border-gray-100 dark:border-gray-700">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">Perguntas frequentes</h2>
          <div className="space-y-5">
            {[
              { q: 'Posso cancelar a qualquer momento?', a: 'Sim. Você pode cancelar a assinatura quando quiser. O acesso permanece ativo até o fim do período pago.' },
              { q: 'O plano gratuito tem limite de agendamentos?', a: 'O plano gratuito permite até 5 agendamentos por mês. Para agendamentos ilimitados, faça upgrade para o plano Pro.' },
              { q: 'Como funciona a comissão da loja?', a: 'Ao ativar a loja no plano Pro, você recebe uma comissão de 10% (padrão, configurável) sobre cada venda realizada através do seu perfil.' },
              { q: 'O pagamento é seguro?', a: 'Sim. Aceitamos Pix e cartão de crédito. Os dados são transmitidos com criptografia de ponta a ponta.' },
            ].map(faq => (
              <div key={faq.q} className="border-b border-gray-100 dark:border-gray-700 pb-5 last:border-0 last:pb-0">
                <p className="font-semibold text-gray-900 dark:text-white mb-1">{faq.q}</p>
                <p className="text-sm text-gray-500 dark:text-gray-400">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Modal de pagamento */}
      {payModal.open && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-3xl p-6 max-w-sm w-full shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">Assinar Plano Pro</h2>
              <button onClick={() => setPayModal(s => ({ ...s, open: false }))} className="text-gray-400 hover:text-gray-600">
                <X size={20} />
              </button>
            </div>
            <p className="text-3xl font-extrabold text-amber-600 dark:text-amber-400 mb-5">R$ 49 <span className="text-base font-normal text-gray-400">/mês</span></p>

            <div className="space-y-3 mb-5">
              {[
                { id: 'pix' as const, label: 'Pix', icon: <QrCode size={16} className="text-green-600" />, bg: 'bg-green-50 dark:bg-green-900/20' },
                { id: 'card' as const, label: 'Cartão', icon: <CreditCard size={16} className="text-blue-600" />, bg: 'bg-blue-50 dark:bg-blue-900/20' },
              ].map(m => (
                <button key={m.id} onClick={() => setPayModal(s => ({ ...s, method: m.id }))}
                  className={`w-full flex items-center gap-3 p-3 rounded-xl border-2 transition-all ${payModal.method === m.id ? 'border-amber-500 bg-amber-50 dark:bg-amber-900/20' : 'border-gray-200 dark:border-gray-700'}`}>
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${m.bg}`}>{m.icon}</div>
                  <span className="text-sm font-medium text-gray-900 dark:text-white">{m.label}</span>
                  {payModal.method === m.id && <CheckCircle size={16} className="text-amber-500 ml-auto" />}
                </button>
              ))}
            </div>

            {payModal.method === 'card' && (
              <div className="space-y-3 mb-5">
                <input value={cardData.number} onChange={e => setCardData(d => ({ ...d, number: e.target.value.replace(/\D/g, '').replace(/(\d{4})/g, '$1 ').trim().slice(0, 19) }))}
                  placeholder="0000 0000 0000 0000" maxLength={19}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono text-sm" />
                <input value={cardData.holder} onChange={e => setCardData(d => ({ ...d, holder: e.target.value.toUpperCase() }))}
                  placeholder="NOME NO CARTÃO"
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm" />
                <div className="grid grid-cols-2 gap-2">
                  <input value={cardData.expiry} onChange={e => setCardData(d => ({ ...d, expiry: e.target.value.replace(/\D/g, '').replace(/(\d{2})(\d)/, '$1/$2').slice(0, 5) }))}
                    placeholder="MM/AA" maxLength={5}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono text-sm" />
                  <input value={cardData.cvv} onChange={e => setCardData(d => ({ ...d, cvv: e.target.value.replace(/\D/g, '').slice(0, 4) }))}
                    placeholder="CVV" maxLength={4}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono text-sm" />
                </div>
              </div>
            )}

            <Button
              onClick={() => subscribeMutation.mutate(payModal.method)}
              loading={subscribeMutation.isPending}
              disabled={payModal.method === 'card' && (!cardData.number || !cardData.holder || !cardData.expiry || !cardData.cvv)}
              className="w-full"
              size="lg"
            >
              Confirmar assinatura — R$ 49/mês
            </Button>
            <p className="text-xs text-center text-gray-400 mt-3">🔒 Pagamento simulado — nenhum valor será cobrado</p>
          </div>
        </div>
      )}
    </div>
  );
}
