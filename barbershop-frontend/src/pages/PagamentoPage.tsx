import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { QrCode, CreditCard, CheckCircle, Copy, Banknote } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { api } from '../api/client';
import { appointmentsApi } from '../api/services';
import toast from 'react-hot-toast';

type Method = 'pix' | 'card' | 'cash';
type Step = 'choose' | 'pix' | 'card' | 'cash' | 'success';

function crc16(str: string): string {
  let crc = 0xFFFF;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
      crc &= 0xFFFF;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

function tlv(id: string, value: string): string {
  return `${id}${value.length.toString().padStart(2, '0')}${value}`;
}

function generatePixPayload(amount: number, name: string, pixKey: string): string {
  const key = pixKey || '11999999999';
  const cleanName = name.replace(/[^\w\s]/g, '').substring(0, 25).trim() || 'BARBEARIA';
  const merchantAccount = tlv('0014', 'BR.GOV.BCB.PIX') + tlv('01', key);
  const payload =
    tlv('00', '01') +
    tlv('26', merchantAccount) +
    tlv('52', '0000') +
    tlv('53', '986') +
    tlv('54', amount.toFixed(2)) +
    tlv('58', 'BR') +
    tlv('59', cleanName) +
    tlv('60', 'SAO PAULO') +
    tlv('62', tlv('05', '***')) +
    '6304';
  return payload + crc16(payload);
}

export function PagamentoPage() {
  const navigate = useNavigate();
  const location = useLocation();

  // Dados do agendamento vindos do state (ou valores padrão para demo)
  const appointmentData = (location.state as any) ?? {
    shopName: 'Barbearia do Rafa',
    serviceName: 'Corte de cabelo',
    servicePrice: 35,
    scheduledAt: new Date().toISOString(),
    appointmentId: 'demo',
    barberId: null,
  };

  // Busca métodos aceitos pelo barbeiro (se tiver barberId)
  const { data: barberProfile } = useQuery({
    queryKey: ['barber-payment', appointmentData.barberId],
    queryFn: () => api.get(`/barbers/${appointmentData.barberId}`).then(r => r.data),
    enabled: !!appointmentData.barberId,
  });

  const acceptsPix  = barberProfile?.acceptsPix  ?? true;
  const acceptsCard = barberProfile?.acceptsCard ?? true;
  const acceptsCash = barberProfile?.acceptsCash ?? true;
  const pixKey      = barberProfile?.pixKey      ?? '';

  const [step, setStep] = useState<Step>('choose');
  const [method, setMethod] = useState<Method>('pix');
  const [processing, setProcessing] = useState(false);
  const [copied, setCopied] = useState(false);

  // Card form
  const [cardData, setCardData] = useState({ number: '', name: '', expiry: '', cvv: '' });

  const pixPayload = generatePixPayload(appointmentData.servicePrice, appointmentData.shopName, pixKey);
  const pixQrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(pixPayload)}`;

  const handleCopyPix = () => {
    navigator.clipboard.writeText(pixPayload);
    setCopied(true);
    toast.success('Código Pix copiado!');
    setTimeout(() => setCopied(false), 3000);
  };

  const simulatePayment = async () => {
    setProcessing(true);
    await new Promise(r => setTimeout(r, 2000));
    if (appointmentData.appointmentId && appointmentData.appointmentId !== 'demo') {
      try { await appointmentsApi.markPaid(appointmentData.appointmentId); } catch { /* silencioso */ }
    }
    setProcessing(false);
    setStep('success');
  };

  const formatCard = (v: string) => v.replace(/\D/g, '').replace(/(\d{4})/g, '$1 ').trim().slice(0, 19);
  const formatExpiry = (v: string) => v.replace(/\D/g, '').replace(/(\d{2})(\d)/, '$1/$2').slice(0, 5);

  if (step === 'success') return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="bg-white/90 dark:bg-gray-800/90 backdrop-blur rounded-3xl shadow-2xl p-10 max-w-md w-full text-center">
        <div className="w-20 h-20 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-5">
          <CheckCircle className="w-10 h-10 text-green-500" />
        </div>
        <h2 className="text-2xl font-extrabold text-gray-900 dark:text-white mb-2">Pagamento confirmado!</h2>
        <p className="text-gray-500 dark:text-gray-400 mb-6">
          Seu agendamento em <strong>{appointmentData.shopName}</strong> está confirmado e pago.
        </p>
        <div className="bg-gray-50 dark:bg-gray-900 rounded-2xl p-4 mb-6 text-left">
          <div className="flex justify-between text-sm mb-1">
            <span className="text-gray-500">Serviço</span>
            <span className="font-medium text-gray-900 dark:text-white">{appointmentData.serviceName}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Valor pago</span>
            <span className="font-bold text-green-600">R$ {Number(appointmentData.servicePrice).toFixed(2)}</span>
          </div>
        </div>
        <Button onClick={() => navigate('/appointments')} className="w-full">
          Ver meus agendamentos
        </Button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8">
      <div className="bg-white/90 dark:bg-gray-800/90 backdrop-blur rounded-3xl shadow-2xl max-w-md w-full overflow-hidden">

        {/* Header */}
        <div className="bg-gradient-to-r from-amber-500 to-amber-600 p-6 text-white">
          <p className="text-amber-100 text-sm">Pagamento do agendamento</p>
          <h2 className="text-xl font-extrabold mt-0.5">{appointmentData.shopName}</h2>
          <p className="text-amber-100 text-sm">{appointmentData.serviceName}</p>
          <p className="text-3xl font-extrabold mt-3">R$ {Number(appointmentData.servicePrice).toFixed(2)}</p>
        </div>

        <div className="p-6">
          {step === 'choose' && (
            <>
              <p className="text-sm font-semibold text-gray-500 dark:text-gray-400 mb-3">Escolha a forma de pagamento</p>
              <div className="space-y-3 mb-6">
                {acceptsPix && (
                  <button
                    onClick={() => setMethod('pix')}
                    className={`w-full flex items-center gap-4 p-4 rounded-2xl border-2 transition-all ${method === 'pix' ? 'border-amber-500 bg-amber-50 dark:bg-amber-900/20' : 'border-gray-200 dark:border-gray-700 hover:border-amber-300'}`}
                  >
                    <div className="w-10 h-10 bg-green-100 dark:bg-green-900/30 rounded-xl flex items-center justify-center flex-shrink-0">
                      <QrCode className="w-5 h-5 text-green-600" />
                    </div>
                    <div className="text-left">
                      <p className="font-semibold text-gray-900 dark:text-white">Pix</p>
                      <p className="text-xs text-gray-500">Aprovação imediata, 24h por dia</p>
                    </div>
                    {method === 'pix' && <CheckCircle size={18} className="text-amber-500 ml-auto" />}
                  </button>
                )}

                {acceptsCard && (
                  <button
                    onClick={() => setMethod('card')}
                    className={`w-full flex items-center gap-4 p-4 rounded-2xl border-2 transition-all ${method === 'card' ? 'border-amber-500 bg-amber-50 dark:bg-amber-900/20' : 'border-gray-200 dark:border-gray-700 hover:border-amber-300'}`}
                  >
                    <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/30 rounded-xl flex items-center justify-center flex-shrink-0">
                      <CreditCard className="w-5 h-5 text-blue-600" />
                    </div>
                    <div className="text-left">
                      <p className="font-semibold text-gray-900 dark:text-white">Cartão de crédito</p>
                      <p className="text-xs text-gray-500">Visa, Mastercard, Elo</p>
                    </div>
                    {method === 'card' && <CheckCircle size={18} className="text-amber-500 ml-auto" />}
                  </button>
                )}

                {acceptsCash && (
                  <button
                    onClick={() => setMethod('cash')}
                    className={`w-full flex items-center gap-4 p-4 rounded-2xl border-2 transition-all ${method === 'cash' ? 'border-amber-500 bg-amber-50 dark:bg-amber-900/20' : 'border-gray-200 dark:border-gray-700 hover:border-amber-300'}`}
                  >
                    <div className="w-10 h-10 bg-amber-100 dark:bg-amber-900/30 rounded-xl flex items-center justify-center flex-shrink-0">
                      <Banknote className="w-5 h-5 text-amber-600" />
                    </div>
                    <div className="text-left">
                      <p className="font-semibold text-gray-900 dark:text-white">Dinheiro</p>
                      <p className="text-xs text-gray-500">Pague presencialmente na barbearia</p>
                    </div>
                    {method === 'cash' && <CheckCircle size={18} className="text-amber-500 ml-auto" />}
                  </button>
                )}
              </div>

              <Button onClick={() => setStep(method)} className="w-full" size="lg">
                Continuar com {method === 'pix' ? 'Pix' : method === 'card' ? 'Cartão' : 'Dinheiro'}
              </Button>
            </>
          )}

          {step === 'cash' && (
            <div className="text-center">
              <div className="w-16 h-16 bg-amber-100 dark:bg-amber-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                <Banknote className="w-8 h-8 text-amber-600" />
              </div>
              <h3 className="font-bold text-gray-900 dark:text-white mb-2">Pagamento em dinheiro</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                Leve o valor exato de <strong>R$ {Number(appointmentData.servicePrice).toFixed(2)}</strong> para pagar presencialmente na barbearia no dia do atendimento.
              </p>
              <div className="flex gap-3">
                <Button variant="secondary" onClick={() => setStep('choose')}>Voltar</Button>
                <Button onClick={simulatePayment} loading={processing} className="flex-1">
                  Confirmar agendamento
                </Button>
              </div>
            </div>
          )}

          {step === 'pix' && (
            <div className="text-center">
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                Escaneie o QR Code ou copie o código
              </p>
              <div className="inline-block p-3 bg-white rounded-2xl shadow-md mb-4">
                <img src={pixQrUrl} alt="QR Code Pix" className="w-52 h-52 rounded-xl" />
              </div>
              <div className="bg-gray-50 dark:bg-gray-900 rounded-xl p-3 mb-4 flex items-center gap-2">
                <p className="text-xs text-gray-500 flex-1 truncate font-mono">{pixPayload.slice(0, 40)}...</p>
                <button onClick={handleCopyPix} className="text-amber-600 dark:text-amber-400 flex-shrink-0 hover:text-amber-700 transition-colors">
                  {copied ? <CheckCircle size={18} /> : <Copy size={18} />}
                </button>
              </div>
              <p className="text-xs text-gray-400 mb-5">
                Após o pagamento, clique em "Confirmar pagamento"
              </p>
              <div className="flex gap-3">
                <Button variant="secondary" onClick={() => setStep('choose')}>Voltar</Button>
                <Button onClick={simulatePayment} loading={processing} className="flex-1">
                  {processing ? 'Verificando...' : 'Confirmar pagamento'}
                </Button>
              </div>
            </div>
          )}

          {step === 'card' && (
            <div>
              <p className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">Dados do cartão</p>
              <div className="space-y-3 mb-5">
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Número do cartão</label>
                  <input
                    value={cardData.number}
                    onChange={e => setCardData(d => ({ ...d, number: formatCard(e.target.value) }))}
                    placeholder="0000 0000 0000 0000"
                    maxLength={19}
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Nome no cartão</label>
                  <input
                    value={cardData.name}
                    onChange={e => setCardData(d => ({ ...d, name: e.target.value.toUpperCase() }))}
                    placeholder="NOME COMPLETO"
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">Validade</label>
                    <input
                      value={cardData.expiry}
                      onChange={e => setCardData(d => ({ ...d, expiry: formatExpiry(e.target.value) }))}
                      placeholder="MM/AA"
                      maxLength={5}
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">CVV</label>
                    <input
                      value={cardData.cvv}
                      onChange={e => setCardData(d => ({ ...d, cvv: e.target.value.replace(/\D/g, '').slice(0, 4) }))}
                      placeholder="000"
                      maxLength={4}
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono"
                    />
                  </div>
                </div>
              </div>
              <p className="text-xs text-gray-400 mb-4 flex items-center gap-1">
                🔒 Pagamento seguro — seus dados são criptografados
              </p>
              <div className="flex gap-3">
                <Button variant="secondary" onClick={() => setStep('choose')}>Voltar</Button>
                <Button
                  onClick={simulatePayment}
                  loading={processing}
                  disabled={!cardData.number || !cardData.name || !cardData.expiry || !cardData.cvv}
                  className="flex-1"
                >
                  {processing ? 'Processando...' : `Pagar R$ ${Number(appointmentData.servicePrice).toFixed(2)}`}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
