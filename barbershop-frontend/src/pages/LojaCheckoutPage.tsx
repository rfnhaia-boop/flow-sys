import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import { barbersApi } from '../api/services';
import { useCart } from '../contexts/CartContext';
import { useAuth } from '../contexts/AuthContext';
import { CheckCircle, QrCode, CreditCard, Package, Store } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { ReviewPrompt } from '../components/ReviewPrompt';
import toast from 'react-hot-toast';

type Step = 'review' | 'payment' | 'success';
type Method = 'pix' | 'card' | 'pickup';

function crc16(str: string): string {
  let crc = 0xFFFF;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) { crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1; crc &= 0xFFFF; }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}
function tlv(id: string, value: string) { return `${id}${value.length.toString().padStart(2, '0')}${value}`; }
function genPix(amount: number): string {
  const merchantAccount = tlv('0014', 'BR.GOV.BCB.PIX') + tlv('01', '11999999999');
  const payload = tlv('00', '01') + tlv('26', merchantAccount) + tlv('52', '0000') +
    tlv('53', '986') + tlv('54', amount.toFixed(2)) + tlv('58', 'BR') +
    tlv('59', 'BARBERSHOP LOJA') + tlv('60', 'SAO PAULO') + tlv('62', tlv('05', '***')) + '6304';
  return payload + crc16(payload);
}

export function LojaCheckoutPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { items: cartItems, total: cartTotal, clear } = useCart();
  const state = location.state as any;

  const items = state?.items ?? cartItems;
  const total = state?.total ?? cartTotal;
  const referralBarberId = state?.referralBarberId ?? null;

  const [step, setStep] = useState<Step>('review');
  const [method, setMethod] = useState<Method>('pix');
  const [processing, setProcessing] = useState(false);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [copied, setCopied] = useState(false);

  const pixPayload = genPix(total);
  const pixQrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(pixPayload)}`;

  const { data: referralBarber } = useQuery({
    queryKey: ['barber', referralBarberId],
    queryFn: () => barbersApi.getById(referralBarberId),
    enabled: !!referralBarberId && step === 'success',
  });

  const createAndPay = async () => {
    setProcessing(true);
    try {
      const res = await api.post('/store/orders', {
        items: items.map((i: any) => ({ productId: i.id, quantity: i.quantity })),
        referralBarberId: referralBarberId || null,
        customerName: name,
        customerEmail: email,
      });
      const oid = res.data.orderId;
      setOrderId(oid);

      if (method === 'pickup') {
        await api.put(`/store/orders/${oid}/pay`, { paymentMethod: 'Retirar e pagar em loja' });
      } else {
        await new Promise(r => setTimeout(r, 2000));
        await api.put(`/store/orders/${oid}/pay`, { paymentMethod: method });
      }
      clear();
      setStep('success');
    } catch {
      toast.error('Erro ao processar pedido.');
    } finally {
      setProcessing(false);
    }
  };

  if (step === 'success') return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-2xl p-10 max-w-md w-full text-center">
        <div className="w-20 h-20 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-5">
          <CheckCircle className="w-10 h-10 text-green-500" />
        </div>
        <h2 className="text-2xl font-extrabold text-gray-900 dark:text-white mb-2">Pedido confirmado!</h2>
        <p className="text-gray-500 dark:text-gray-400 mb-2">
          Seu pedido foi realizado com sucesso. Em breve você receberá atualizações.
        </p>
        <p className="text-xs text-amber-600 dark:text-amber-400 mb-6">
          Pagamento simulado (modo demonstração) — nenhum valor foi cobrado.
        </p>
        <p className="text-sm text-gray-400 mb-6">Pedido #{orderId?.slice(0, 8).toUpperCase()}</p>
        {referralBarber && (
          <ReviewPrompt
            barberProfileId={referralBarber.id}
            googleQuery={[referralBarber.shopName, referralBarber.address, referralBarber.neighborhood, referralBarber.city, referralBarber.state].filter(Boolean).join(', ')}
            accent="#d97706"
            className="mb-6 text-left"
          />
        )}
        <div className="flex flex-col gap-3">
          <Button onClick={() => navigate(referralBarberId ? `/loja?ref=${referralBarberId}` : '/loja')} className="w-full">Continuar comprando</Button>
          <button onClick={() => navigate('/')} className="text-sm text-gray-400 hover:text-gray-600 transition-colors">
            Voltar ao início
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen py-8 px-4">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-3xl font-extrabold text-gray-900 dark:text-white mb-6">Finalizar compra</h1>

        {step === 'review' && (
          <div className="space-y-4">
            <div className="bg-white dark:bg-gray-800 rounded-2xl p-5 border border-gray-100 dark:border-gray-700 shadow-sm">
              <h2 className="font-bold text-gray-900 dark:text-white mb-4">Itens do pedido</h2>
              <div className="space-y-3">
                {items.map((item: any) => (
                  <div key={item.id} className="flex items-center gap-3">
                    {item.imageUrl ? (
                      <img src={item.imageUrl} alt={item.name} className="w-12 h-12 rounded-xl object-cover flex-shrink-0" />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-amber-100 flex items-center justify-center flex-shrink-0">
                        <Package size={16} className="text-amber-600" />
                      </div>
                    )}
                    <div className="flex-1">
                      <p className="text-sm font-medium text-gray-900 dark:text-white">{item.name}</p>
                      <p className="text-xs text-gray-400">Qtd: {item.quantity}</p>
                    </div>
                    <p className="text-sm font-bold text-amber-600">R$ {(item.price * item.quantity).toFixed(2)}</p>
                  </div>
                ))}
              </div>
              <div className="border-t border-gray-100 dark:border-gray-700 mt-4 pt-4 flex justify-between items-center">
                <span className="font-semibold text-gray-900 dark:text-white">Total</span>
                <span className="text-2xl font-extrabold text-amber-600">R$ {total.toFixed(2)}</span>
              </div>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-2xl p-5 border border-gray-100 dark:border-gray-700 shadow-sm">
              <h2 className="font-bold text-gray-900 dark:text-white mb-4">Seus dados</h2>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Nome completo</label>
                  <input value={name} onChange={e => setName(e.target.value)} placeholder="Seu nome"
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm" />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">E-mail</label>
                  <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="seu@email.com"
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm" />
                </div>
              </div>
            </div>

            <Button onClick={() => setStep('payment')} disabled={!name || !email} size="lg" className="w-full">
              Continuar para pagamento
            </Button>
          </div>
        )}

        {step === 'payment' && (
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 border border-gray-100 dark:border-gray-700 shadow-sm">
            <div className="mb-5 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-900/20 dark:border-amber-700/50 px-4 py-3">
              <span className="text-sm text-amber-800 dark:text-amber-300">
                <strong>Modo demonstração:</strong> este pagamento é simulado, nenhum valor será cobrado de verdade.
              </span>
            </div>
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-bold text-gray-900 dark:text-white">Pagamento</h2>
              <span className="text-2xl font-extrabold text-amber-600">R$ {total.toFixed(2)}</span>
            </div>

            <div className="space-y-3 mb-6">
              {[
                { id: 'pix' as const, label: 'Pix', sub: 'Aprovação imediata', icon: <QrCode size={18} className="text-green-600" />, bg: 'bg-green-50 dark:bg-green-900/20' },
                { id: 'card' as const, label: 'Cartão de crédito', sub: 'Simulação segura — sem dados do cartão', icon: <CreditCard size={18} className="text-blue-600" />, bg: 'bg-blue-50 dark:bg-blue-900/20' },
                { id: 'pickup' as const, label: 'Retirar e pagar em loja', sub: 'Retire seu pedido e pague presencialmente', icon: <Store size={18} className="text-amber-600" />, bg: 'bg-amber-50 dark:bg-amber-900/20' },
              ].map(m => (
                <button key={m.id} onClick={() => setMethod(m.id)}
                  className={`w-full flex items-center gap-4 p-4 rounded-2xl border-2 transition-all ${method === m.id ? 'border-amber-500 bg-amber-50 dark:bg-amber-900/20' : 'border-gray-200 dark:border-gray-700 hover:border-amber-300'}`}>
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${m.bg}`}>{m.icon}</div>
                  <div className="text-left">
                    <p className="font-semibold text-gray-900 dark:text-white text-sm">{m.label}</p>
                    <p className="text-xs text-gray-500">{m.sub}</p>
                  </div>
                  {method === m.id && <CheckCircle size={18} className="text-amber-500 ml-auto" />}
                </button>
              ))}
            </div>

            {method === 'pix' && (
              <div className="text-center mb-4">
                <div className="inline-block p-3 bg-white rounded-2xl shadow-md mb-3">
                  <img src={pixQrUrl} alt="QR Code Pix (demonstração)" className="w-44 h-44 rounded-xl" />
                </div>
                <p className="text-[11px] text-gray-400 mb-2">QR Code de demonstração — não é uma chave Pix real</p>
                <button
                  onClick={() => { navigator.clipboard.writeText(pixPayload); setCopied(true); setTimeout(() => setCopied(false), 3000); toast.success('Código copiado (demonstração)'); }}
                  className="text-xs text-amber-600 dark:text-amber-400 hover:underline">
                  {copied ? '✓ Copiado!' : 'Copiar código Pix'}
                </button>
              </div>
            )}

            {method === 'card' && (
              <p className="mb-4 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-200">
                No modo demonstração, não solicitamos nem armazenamos dados de cartão.
              </p>
            )}

            {method === 'pickup' && (
              <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                Seu pedido ficará reservado para retirada na loja física. Pague o valor de <strong>R$ {total.toFixed(2)}</strong> presencialmente ao buscá-lo.
              </p>
            )}

            <div className="flex gap-3">
              <Button variant="secondary" onClick={() => setStep('review')}>Voltar</Button>
              <Button onClick={createAndPay} loading={processing} className="flex-1">
                {processing ? 'Processando...' : method === 'pickup' ? 'Confirmar retirada em loja' : `Simular pagamento de R$ ${total.toFixed(2)}`}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}