import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { QrCode, CreditCard, CheckCircle, Copy, Banknote, ChevronLeft } from 'lucide-react';
import { GlassButton } from '../ui/glass-button';
import { api } from '../../api/client';
import { appointmentsApi } from '../../api/services';
import { generatePixPayload } from '../../utils/pix';
import toast from 'react-hot-toast';

type Method = 'pix' | 'card' | 'cash';
type Step = 'choose' | 'pix' | 'card' | 'cash';

interface AppointmentPaymentData {
  appointmentId: string;
  barberId: string | null;
  shopName: string;
  serviceName: string;
  servicePrice: number;
}

interface PaymentPanelProps {
  appointmentData: AppointmentPaymentData;
  onSuccess: () => void;
  onBack: () => void;
}

export function PaymentPanel({ appointmentData, onSuccess, onBack }: PaymentPanelProps) {
  const { data: barberProfile } = useQuery({
    queryKey: ['barber-payment', appointmentData.barberId],
    queryFn: () => api.get(`/barbers/${appointmentData.barberId}`).then(r => r.data),
    enabled: !!appointmentData.barberId,
  });

  const acceptsPix = barberProfile?.acceptsPix ?? true;
  const acceptsCard = barberProfile?.acceptsCard ?? true;
  const acceptsCash = barberProfile?.acceptsCash ?? true;
  const pixKey = barberProfile?.pixKey ?? '';

  const [step, setStep] = useState<Step>('choose');
  const [method, setMethod] = useState<Method>('pix');
  const [processing, setProcessing] = useState(false);
  const [copied, setCopied] = useState(false);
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
    await new Promise(r => setTimeout(r, 1500));
    try { await appointmentsApi.markPaid(appointmentData.appointmentId); } catch { /* silencioso */ }
    setProcessing(false);
    toast.success('Pagamento confirmado!');
    onSuccess();
  };

  const formatCard = (v: string) => v.replace(/\D/g, '').replace(/(\d{4})/g, '$1 ').trim().slice(0, 19);
  const formatExpiry = (v: string) => v.replace(/\D/g, '').replace(/(\d{2})(\d)/, '$1/$2').slice(0, 5);

  const inputStyle = { background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', color: '#fff' } as React.CSSProperties;

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-3 px-5 pt-4 pb-2">
        <button onClick={step === 'choose' ? onBack : () => setStep('choose')} className="w-8 h-8 flex items-center justify-center rounded-full bg-white/[0.04] text-zinc-400 hover:text-white border border-white/[0.06] transition-colors">
          <ChevronLeft size={16} />
        </button>
        <h3 className="text-sm font-bold text-white">Pagar Agendamento</h3>
      </div>

      <div className="flex-1 overflow-y-auto px-5 pb-5">
        <div className="rounded-2xl p-4 mb-4" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
          <p className="text-xs text-zinc-500">{appointmentData.shopName} — {appointmentData.serviceName}</p>
          <p className="text-2xl font-black text-white mt-1">R$ {appointmentData.servicePrice.toFixed(2)}</p>
        </div>

        {step === 'choose' && (
          <>
            <p className="text-xs font-bold uppercase tracking-wider text-zinc-500 mb-3">Escolha a forma de pagamento</p>
            <div className="space-y-2 mb-5">
              {acceptsPix && (
                <button onClick={() => setMethod('pix')} className={`w-full flex items-center gap-3 p-3.5 rounded-xl border transition-all ${method === 'pix' ? 'border-white/30 bg-white/[0.06]' : 'border-white/[0.06] hover:border-white/15'}`}>
                  <QrCode size={18} className="text-green-400 flex-shrink-0" />
                  <div className="text-left flex-1">
                    <p className="text-sm font-semibold text-white">Pix</p>
                    <p className="text-[11px] text-zinc-500">Aprovação imediata</p>
                  </div>
                  {method === 'pix' && <CheckCircle size={16} className="text-white/70" />}
                </button>
              )}
              {acceptsCard && (
                <button onClick={() => setMethod('card')} className={`w-full flex items-center gap-3 p-3.5 rounded-xl border transition-all ${method === 'card' ? 'border-white/30 bg-white/[0.06]' : 'border-white/[0.06] hover:border-white/15'}`}>
                  <CreditCard size={18} className="text-blue-400 flex-shrink-0" />
                  <div className="text-left flex-1">
                    <p className="text-sm font-semibold text-white">Cartão de crédito</p>
                    <p className="text-[11px] text-zinc-500">Visa, Mastercard, Elo</p>
                  </div>
                  {method === 'card' && <CheckCircle size={16} className="text-white/70" />}
                </button>
              )}
              {acceptsCash && (
                <button onClick={() => setMethod('cash')} className={`w-full flex items-center gap-3 p-3.5 rounded-xl border transition-all ${method === 'cash' ? 'border-white/30 bg-white/[0.06]' : 'border-white/[0.06] hover:border-white/15'}`}>
                  <Banknote size={18} className="text-amber-400 flex-shrink-0" />
                  <div className="text-left flex-1">
                    <p className="text-sm font-semibold text-white">Dinheiro</p>
                    <p className="text-[11px] text-zinc-500">Pague presencialmente</p>
                  </div>
                  {method === 'cash' && <CheckCircle size={16} className="text-white/70" />}
                </button>
              )}
            </div>
            <GlassButton onClick={() => setStep(method)} size="default" className="w-full" contentClassName="flex items-center justify-center font-black uppercase tracking-widest w-full text-xs">
              Continuar
            </GlassButton>
          </>
        )}

        {step === 'cash' && (
          <div className="text-center">
            <Banknote size={32} className="text-amber-400 mx-auto mb-4" />
            <p className="text-sm text-zinc-400 mb-6">
              Leve o valor exato de <strong className="text-white">R$ {appointmentData.servicePrice.toFixed(2)}</strong> para pagar presencialmente no dia do atendimento.
            </p>
            <GlassButton onClick={simulatePayment} size="default" className="w-full" contentClassName="flex items-center justify-center font-black uppercase tracking-widest w-full text-xs">
              {processing ? 'Confirmando...' : 'Confirmar agendamento'}
            </GlassButton>
          </div>
        )}

        {step === 'pix' && (
          <div className="text-center">
            <p className="text-xs text-zinc-500 mb-4">Escaneie o QR Code ou copie o código</p>
            <div className="inline-block p-3 bg-white rounded-2xl mb-4">
              <img src={pixQrUrl} alt="QR Code Pix" className="w-44 h-44 rounded-xl" />
            </div>
            <div className="rounded-xl p-3 mb-4 flex items-center gap-2" style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)' }}>
              <p className="text-[11px] text-zinc-500 flex-1 truncate font-mono">{pixPayload.slice(0, 32)}...</p>
              <button onClick={handleCopyPix} className="text-zinc-300 hover:text-white transition-colors flex-shrink-0">
                {copied ? <CheckCircle size={16} /> : <Copy size={16} />}
              </button>
            </div>
            <GlassButton onClick={simulatePayment} size="default" className="w-full" contentClassName="flex items-center justify-center font-black uppercase tracking-widest w-full text-xs">
              {processing ? 'Verificando...' : 'Confirmar pagamento'}
            </GlassButton>
          </div>
        )}

        {step === 'card' && (
          <div>
            <div className="space-y-3 mb-4">
              <input value={cardData.number} onChange={e => setCardData(d => ({ ...d, number: formatCard(e.target.value) }))} placeholder="Número do cartão" maxLength={19} className="w-full px-4 py-3 rounded-xl outline-none font-mono text-sm" style={inputStyle} />
              <input value={cardData.name} onChange={e => setCardData(d => ({ ...d, name: e.target.value.toUpperCase() }))} placeholder="Nome no cartão" className="w-full px-4 py-3 rounded-xl outline-none text-sm" style={inputStyle} />
              <div className="grid grid-cols-2 gap-3">
                <input value={cardData.expiry} onChange={e => setCardData(d => ({ ...d, expiry: formatExpiry(e.target.value) }))} placeholder="MM/AA" maxLength={5} className="w-full px-4 py-3 rounded-xl outline-none font-mono text-sm" style={inputStyle} />
                <input value={cardData.cvv} onChange={e => setCardData(d => ({ ...d, cvv: e.target.value.replace(/\D/g, '').slice(0, 4) }))} placeholder="CVV" maxLength={4} className="w-full px-4 py-3 rounded-xl outline-none font-mono text-sm" style={inputStyle} />
              </div>
            </div>
            <GlassButton
              onClick={simulatePayment}
              disabled={!cardData.number || !cardData.name || !cardData.expiry || !cardData.cvv}
              size="default" className="w-full" contentClassName="flex items-center justify-center font-black uppercase tracking-widest w-full text-xs"
            >
              {processing ? 'Processando...' : `Pagar R$ ${appointmentData.servicePrice.toFixed(2)}`}
            </GlassButton>
          </div>
        )}
      </div>
    </div>
  );
}
