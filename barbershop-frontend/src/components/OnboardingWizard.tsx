import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X, ChevronRight, ChevronLeft, Check,
  Store, FileText, Scissors, Image, Palette, Clock,
  Sparkles, PenLine, ChevronDown, ChevronUp,
} from 'lucide-react';
import { api } from '../api/client';
import { availabilityApi } from '../api/services';
import { WeeklyAvailabilityEditor } from './availability/WeeklyAvailabilityEditor';
import type { AvailabilityDay, SetAvailabilityDay } from '../types';
import toast from 'react-hot-toast';

interface WizardData {
  shopName: string;
  barberName: string;
  whatsApp: string;
  cep: string;
  street: string;
  number: string;
  neighborhood: string;
  city: string;
  state: string;
  description: string;
  specialties: string;
  services: ServiceOption[];
  packStyle: 'neon' | 'human';
  accentColor: string;
  availabilityDays: SetAvailabilityDay[];
}

// Padrão sugerido pro primeiro cadastro: seg-sáb 09h-19h, domingo fechado — mesma sugestão de
// antes, só que agora expressa no formato de períodos (Entrega 3, Bloco 1).
const ONBOARDING_DEFAULT_AVAILABILITY: AvailabilityDay[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  .map(dayOfWeek => ({ dayOfWeek, source: 'General' as const, isWorking: true, slotIntervalMinutes: 30, periods: [{ startTime: '09:00', endTime: '19:00' }] }));

interface ServiceOption {
  key: string;
  name: string;
  price: number;
  duration: number;
  selected: boolean;
  emoji: string;
  description: string;
}

const DEFAULT_SERVICES: ServiceOption[] = [
  { key: 'corte', name: 'Corte de Cabelo', price: 40, duration: 30, selected: false, emoji: '✂️', description: '' },
  { key: 'barba', name: 'Barba Completa', price: 35, duration: 25, selected: false, emoji: '🪒', description: '' },
  { key: 'sobrancelha', name: 'Sobrancelha', price: 20, duration: 15, selected: false, emoji: '👁️', description: '' },
  { key: 'combo', name: 'Combo Corte + Barba', price: 65, duration: 50, selected: false, emoji: '💈', description: '' },
  { key: 'bigode', name: 'Bigode', price: 15, duration: 10, selected: false, emoji: '👨', description: '' },
  { key: 'descolorir', name: 'Descoloração', price: 80, duration: 60, selected: false, emoji: '🎨', description: '' },
  { key: 'pigmentacao', name: 'Pigmentação', price: 90, duration: 45, selected: false, emoji: '🖌️', description: '' },
  { key: 'hidratacao', name: 'Hidratação Capilar', price: 50, duration: 30, selected: false, emoji: '💧', description: '' },
];

const ACCENT_COLORS = [
  { name: 'Gold', value: '#c8a55a' },
  { name: 'Teal', value: '#5DCAA5' },
  { name: 'Purple', value: '#7F77DD' },
  { name: 'Coral', value: '#D85A30' },
  { name: 'Blue', value: '#378ADD' },
  { name: 'Pink', value: '#ED93B1' },
];

const STEPS = [
  { icon: Store, title: 'Seu negócio' },
  { icon: FileText, title: 'Sobre sua marca' },
  { icon: Scissors, title: 'Seus serviços' },
  { icon: Image, title: 'Estilo visual' },
  { icon: Palette, title: 'Cor destaque' },
  { icon: Clock, title: 'Horários' },
];

const GROQ_KEY = import.meta.env.VITE_GROQ_API_KEY || '';

async function generateWithAI(prompt: string): Promise<string> {
  if (!GROQ_KEY) {
    toast.error('Chave da IA não configurada (VITE_GROQ_API_KEY)');
    return '';
  }
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${GROQ_KEY}` },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      messages: [
        { role: 'system', content: 'Você é um copywriter brasileiro especializado em negócios locais. Respostas curtas, diretas, profissionais. Sem aspas, sem emojis, sem markdown.' },
        { role: 'user', content: prompt },
      ],
      temperature: 0.7,
      max_tokens: 200,
    }),
  });
  const json = await res.json();
  return json.choices?.[0]?.message?.content?.trim() || '';
}

interface Props {
  initialData?: Partial<WizardData>;
  onComplete: (data: WizardData) => void;
  onClose: () => void;
}

export function OnboardingWizard({ initialData, onComplete, onClose }: Props) {
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [cepLoading, setCepLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [descMode, setDescMode] = useState<'choose' | 'write' | 'ai'>('choose');
  const [expandedService, setExpandedService] = useState<string | null>(null);
  const [aiServiceKey, setAiServiceKey] = useState<string | null>(null);

  const [data, setData] = useState<WizardData>({
    shopName: initialData?.shopName || '',
    barberName: initialData?.barberName || '',
    whatsApp: initialData?.whatsApp || '',
    cep: '',
    street: '',
    number: '',
    neighborhood: initialData?.neighborhood || '',
    city: initialData?.city || '',
    state: '',
    description: initialData?.description || '',
    specialties: initialData?.specialties || '',
    services: DEFAULT_SERVICES,
    packStyle: 'neon',
    accentColor: '#c8a55a',
    availabilityDays: [],
  });

  const update = (partial: Partial<WizardData>) => setData(d => ({ ...d, ...partial }));

  const updateService = (key: string, partial: Partial<ServiceOption>) => {
    setData(d => ({
      ...d,
      services: d.services.map(s => s.key === key ? { ...s, ...partial } : s),
    }));
  };

  const toggleService = (key: string) => {
    setData(d => ({
      ...d,
      services: d.services.map(s => s.key === key ? { ...s, selected: !s.selected } : s),
    }));
  };

  const fetchCep = async (cep: string) => {
    const clean = cep.replace(/\D/g, '');
    if (clean.length !== 8) return;
    setCepLoading(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${clean}/json/`);
      const json = await res.json();
      if (!json.erro) {
        update({
          street: json.logradouro || '',
          neighborhood: json.bairro || '',
          city: json.localidade || '',
          state: json.uf || '',
        });
      } else {
        toast.error('CEP não encontrado');
      }
    } catch {
      toast.error('Erro ao buscar CEP');
    } finally {
      setCepLoading(false);
    }
  };

  const handleCepChange = (value: string) => {
    const masked = value.replace(/\D/g, '').replace(/(\d{5})(\d)/, '$1-$2').slice(0, 9);
    update({ cep: masked });
    if (masked.replace(/\D/g, '').length === 8) fetchCep(masked);
  };

  const handleGenerateDescription = async () => {
    setAiLoading(true);
    try {
      const prompt = `Crie uma descrição curta (2-3 frases) para uma barbearia/salão chamada "${data.shopName}"${data.barberName ? `, do profissional ${data.barberName}` : ''}${data.city ? `, em ${data.city}` : ''}${data.specialties ? `. Especialidades: ${data.specialties}` : ''}. A descrição deve ser profissional e convidativa.`;
      const text = await generateWithAI(prompt);
      if (text) {
        update({ description: text });
        setDescMode('write');
      }
    } catch {
      toast.error('Erro ao gerar descrição');
    } finally {
      setAiLoading(false);
    }
  };

  const handleGenerateServiceDesc = async (svc: ServiceOption) => {
    setAiServiceKey(svc.key);
    try {
      const prompt = `Crie uma descrição curta (1 frase) para o serviço "${svc.name}" de uma barbearia chamada "${data.shopName}". Preço: R$${svc.price}, duração: ${svc.duration} min. Seja direto e profissional.`;
      const text = await generateWithAI(prompt);
      if (text) updateService(svc.key, { description: text });
    } catch {
      toast.error('Erro ao gerar descrição');
    } finally {
      setAiServiceKey(null);
    }
  };

  const canNext = () => {
    if (step === 0) return data.shopName.trim().length > 0;
    if (step === 2) return data.services.some(s => s.selected);
    return true;
  };

  const handleFinish = async () => {
    setSaving(true);
    try {
      const address = data.street ? `${data.street}${data.number ? `, ${data.number}` : ''}` : '';

      await api.put('/barbers/profile', {
        shopName: data.shopName,
        barberName: data.barberName,
        whatsApp: data.whatsApp || '00000000000',
        description: data.description,
        neighborhood: data.neighborhood,
        city: data.city,
        state: data.state,
        address,
        specialties: data.specialties,
        accentColor: data.accentColor,
      });

      const selected = data.services.filter(s => s.selected);
      for (const svc of selected) {
        try {
          await api.post('/services', {
            name: svc.name,
            description: svc.description || null,
            price: svc.price,
            durationMinutes: svc.duration,
            imageUrl: `/packs/${data.packStyle}/${svc.key}.png`,
          });
        } catch { /* service may already exist */ }
      }

      await availabilityApi.setGeneral(data.availabilityDays);

      toast.success('Página criada com sucesso!');
      onComplete(data);
    } catch {
      toast.error('Erro ao salvar. Tente novamente.');
    } finally {
      setSaving(false);
    }
  };

  const inputStyle = {} as React.CSSProperties;

  const labelStyle = { color: '#666' } as React.CSSProperties;
  const textStyle = { color: 'var(--text)' } as React.CSSProperties;
  const mutedStyle = { color: 'var(--text-faint)' } as React.CSSProperties;
  const faintStyle = { color: '#aaa' } as React.CSSProperties;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)' }}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.95, opacity: 0, y: 20 }}
        className="glass-panel !rounded-3xl w-full max-w-lg max-h-[90vh] overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="p-5 pb-0">
          <div className="flex items-center justify-between mb-3">
            <img src="/logo-preta-png.png" alt="Flow" className="h-10 select-none" style={{ filter: 'brightness(0.8)' }} />
            <button onClick={onClose} className="p-2 rounded-xl transition-all hover:bg-white/5" style={{ color: 'var(--text-faint)' }}>
              <X size={18} />
            </button>
          </div>
          <div className="flex items-center gap-3">
            {(() => { const Icon = STEPS[step].icon; return <Icon size={18} style={{ color: data.accentColor }} />; })()}
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em]" style={{ color: 'var(--text-faint)' }}>
                Passo {step + 1} de {STEPS.length}
              </p>
              <h2 className="text-base font-semibold" style={{ color: 'var(--text)', fontFamily: 'var(--font-display)' }}>
                {STEPS[step].title}
              </h2>
            </div>
          </div>
        </div>

        {/* Progress bar */}
        <div className="mx-5 mt-3 h-1 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.06)' }}>
          <motion.div
            className="h-full rounded-full"
            style={{ background: data.accentColor }}
            animate={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
            transition={{ duration: 0.3 }}
          />
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5">
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
            >
              {/* STEP 0 — Negócio */}
              {step === 0 && (
                <div className="space-y-4">
                  <div>
                    <label className="text-[10px] uppercase tracking-widest mb-1.5 block" style={{ color: 'var(--text-faint)' }}>Nome do espaço *</label>
                    <input value={data.shopName} onChange={e => update({ shopName: e.target.value })}
                      placeholder="Ex: Barbearia Premium" className="w-full px-4 py-3 rounded-xl outline-none" style={inputStyle} />
                  </div>
                  <div>
                    <label className="text-[10px] uppercase tracking-widest mb-1.5 block" style={{ color: 'var(--text-faint)' }}>Seu nome profissional</label>
                    <input value={data.barberName} onChange={e => update({ barberName: e.target.value })}
                      placeholder="Ex: João Silva" className="w-full px-4 py-3 rounded-xl outline-none" style={inputStyle} />
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="col-span-2">
                      <label className="text-[10px] uppercase tracking-widest mb-1.5 block" style={{ color: 'var(--text-faint)' }}>CEP</label>
                      <div className="relative">
                        <input value={data.cep} onChange={e => handleCepChange(e.target.value)}
                          placeholder="00000-000" className="w-full px-4 py-3 rounded-xl outline-none" style={inputStyle} />
                        {cepLoading && (
                          <div className="absolute right-3 top-1/2 -translate-y-1/2">
                            <div className="w-4 h-4 border-2 border-t-transparent rounded-full animate-spin" style={{ borderColor: data.accentColor, borderTopColor: 'transparent' }} />
                          </div>
                        )}
                      </div>
                    </div>
                    <div>
                      <label className="text-[10px] uppercase tracking-widest mb-1.5 block" style={{ color: 'var(--text-faint)' }}>Número</label>
                      <input value={data.number} onChange={e => update({ number: e.target.value })}
                        placeholder="123" className="w-full px-4 py-3 rounded-xl outline-none" style={inputStyle} />
                    </div>
                  </div>
                  {data.street && (
                    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                      className="p-3 rounded-xl text-sm" style={{ background: `${data.accentColor}10`, border: `1px solid ${data.accentColor}20`, color: 'var(--text-muted)' }}>
                      📍 {data.street}{data.number ? `, ${data.number}` : ''} — {data.neighborhood}, {data.city}/{data.state}
                    </motion.div>
                  )}
                </div>
              )}

              {/* STEP 1 — Descrição com opção IA */}
              {step === 1 && (
                <div className="space-y-4">
                  <div>
                    <label className="text-[10px] uppercase tracking-widest mb-1.5 block" style={{ color: 'var(--text-faint)' }}>Especialidades</label>
                    <input value={data.specialties} onChange={e => update({ specialties: e.target.value })}
                      placeholder="Degradê, Barba, Social, Platinado..." className="w-full px-4 py-3 rounded-xl outline-none" style={inputStyle} />
                  </div>

                  <div>
                    <label className="text-[10px] uppercase tracking-widest mb-3 block" style={{ color: 'var(--text-faint)' }}>Descrição do seu espaço</label>

                    {descMode === 'choose' && !data.description && (
                      <div className="grid grid-cols-2 gap-3">
                        <button
                          onClick={() => setDescMode('write')}
                          className="flex flex-col items-center gap-3 p-5 rounded-xl transition-all hover:scale-[1.02]"
                          style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)' }}
                        >
                          <PenLine size={24} style={{ color: data.accentColor }} />
                          <span className="text-sm font-medium" style={{ color: 'var(--text)' }}>Escrever</span>
                          <span className="text-[10px] text-center" style={{ color: 'var(--text-faint)' }}>Escreva sua própria descrição</span>
                        </button>
                        <button
                          onClick={handleGenerateDescription}
                          disabled={aiLoading}
                          className="flex flex-col items-center gap-3 p-5 rounded-xl transition-all hover:scale-[1.02] relative overflow-hidden"
                          style={{ background: `${data.accentColor}10`, border: `1px solid ${data.accentColor}30` }}
                        >
                          {aiLoading ? (
                            <div className="w-6 h-6 border-2 border-t-transparent rounded-full animate-spin" style={{ borderColor: data.accentColor, borderTopColor: 'transparent' }} />
                          ) : (
                            <Sparkles size={24} style={{ color: data.accentColor }} />
                          )}
                          <span className="text-sm font-medium" style={{ color: 'var(--text)' }}>Gerar com IA</span>
                          <span className="text-[10px] text-center" style={{ color: 'var(--text-faint)' }}>A IA cria baseado no seu negócio</span>
                        </button>
                      </div>
                    )}

                    {(descMode !== 'choose' || data.description) && (
                      <div className="space-y-2">
                        <textarea value={data.description} onChange={e => update({ description: e.target.value })}
                          rows={4} placeholder="Fale um pouco da sua marca, há quanto tempo atua, diferenciais..."
                          className="w-full px-4 py-3 rounded-xl outline-none resize-none" style={inputStyle} />
                        <div className="flex gap-2">
                          <button
                            onClick={handleGenerateDescription}
                            disabled={aiLoading}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium transition-all"
                            style={{ background: `${data.accentColor}15`, color: data.accentColor, border: `1px solid ${data.accentColor}30` }}
                          >
                            {aiLoading ? (
                              <div className="w-3 h-3 border-2 border-t-transparent rounded-full animate-spin" style={{ borderColor: data.accentColor, borderTopColor: 'transparent' }} />
                            ) : (
                              <Sparkles size={12} />
                            )}
                            {data.description ? 'Regenerar com IA' : 'Gerar com IA'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* STEP 2 — Serviços editáveis */}
              {step === 2 && (
                <div className="space-y-2">
                  <p className="text-xs mb-3" style={{ color: 'var(--text-faint)' }}>Selecione e personalize seus serviços</p>
                  {data.services.map(svc => (
                    <div key={svc.key} className="rounded-xl overflow-hidden transition-all"
                      style={{
                        background: svc.selected ? `${data.accentColor}08` : 'rgba(255,255,255,0.02)',
                        border: `1px solid ${svc.selected ? data.accentColor + '40' : 'rgba(255,255,255,0.06)'}`,
                      }}>
                      <div className="flex items-center gap-3 p-3 cursor-pointer"
                        onClick={() => toggleService(svc.key)}
                      >
                        <span className="text-xl w-8 text-center">{svc.emoji}</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium" style={{ color: svc.selected ? 'var(--text)' : 'var(--text-muted)' }}>{svc.name}</p>
                          <p className="text-[10px]" style={{ color: 'var(--text-faint)' }}>R$ {svc.price} · {svc.duration} min</p>
                        </div>
                        <div className="flex items-center gap-2">
                          {svc.selected && (
                            <div
                              onClick={e => { e.stopPropagation(); setExpandedService(expandedService === svc.key ? null : svc.key); }}
                              className="p-1.5 rounded-lg transition-all hover:bg-white/5 cursor-pointer"
                              style={{ color: 'var(--text-faint)' }}
                            >
                              {expandedService === svc.key ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                            </div>
                          )}
                          <div className="w-6 h-6 rounded-lg flex items-center justify-center"
                            style={{
                              background: svc.selected ? data.accentColor : 'rgba(255,255,255,0.06)',
                              color: svc.selected ? '#0a0a0a' : 'transparent',
                            }}>
                            <Check size={14} />
                          </div>
                        </div>
                      </div>

                      <AnimatePresence>
                        {svc.selected && expandedService === svc.key && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            className="overflow-hidden"
                          >
                            <div className="px-3 pb-3 space-y-3" style={{ borderTop: '1px solid rgba(255,255,255,0.04)' }}>
                              <div className="grid grid-cols-2 gap-3 pt-3">
                                <div>
                                  <label className="text-[10px] uppercase tracking-widest mb-1 block" style={{ color: 'var(--text-faint)' }}>Preço (R$)</label>
                                  <input type="number" value={svc.price}
                                    onChange={e => updateService(svc.key, { price: Number(e.target.value) })}
                                    className="w-full px-3 py-2 rounded-lg outline-none text-sm" style={inputStyle} />
                                </div>
                                <div>
                                  <label className="text-[10px] uppercase tracking-widest mb-1 block" style={{ color: 'var(--text-faint)' }}>Duração (min)</label>
                                  <input type="number" value={svc.duration}
                                    onChange={e => updateService(svc.key, { duration: Number(e.target.value) })}
                                    className="w-full px-3 py-2 rounded-lg outline-none text-sm" style={inputStyle} />
                                </div>
                              </div>
                              <div>
                                <label className="text-[10px] uppercase tracking-widest mb-1 block" style={{ color: 'var(--text-faint)' }}>Descrição do serviço</label>
                                <textarea value={svc.description}
                                  onChange={e => updateService(svc.key, { description: e.target.value })}
                                  rows={2} placeholder="Descreva o serviço..."
                                  className="w-full px-3 py-2 rounded-lg outline-none resize-none text-sm" style={inputStyle} />
                                <button
                                  onClick={() => handleGenerateServiceDesc(svc)}
                                  disabled={aiServiceKey === svc.key}
                                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium transition-all mt-1.5"
                                  style={{ background: `${data.accentColor}15`, color: data.accentColor, border: `1px solid ${data.accentColor}30` }}
                                >
                                  {aiServiceKey === svc.key ? (
                                    <div className="w-3 h-3 border-2 border-t-transparent rounded-full animate-spin" style={{ borderColor: data.accentColor, borderTopColor: 'transparent' }} />
                                  ) : (
                                    <Sparkles size={12} />
                                  )}
                                  Gerar com IA
                                </button>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  ))}
                </div>
              )}

              {/* STEP 3 — Pack visual */}
              {step === 3 && (
                <div className="space-y-4">
                  <p className="text-xs mb-2" style={{ color: 'var(--text-faint)' }}>Escolha o estilo das imagens dos seus serviços</p>
                  {(['neon', 'human'] as const).map(pack => (
                    <button
                      key={pack}
                      onClick={() => update({ packStyle: pack })}
                      className="w-full rounded-2xl overflow-hidden transition-all"
                      style={{
                        border: `2px solid ${data.packStyle === pack ? data.accentColor : 'rgba(255,255,255,0.06)'}`,
                      }}
                    >
                      <div className="grid grid-cols-4 gap-0.5">
                        {['corte', 'barba', 'sobrancelha', 'combo'].map(svc => (
                          <img key={svc} src={`/packs/${pack}/${svc}.png`} alt={svc}
                            className="w-full aspect-square object-cover" />
                        ))}
                      </div>
                      <div className="p-3 flex items-center justify-between"
                        style={{ background: data.packStyle === pack ? `${data.accentColor}15` : 'rgba(255,255,255,0.03)' }}>
                        <span className="text-sm font-medium" style={{ color: 'var(--text)' }}>
                          {pack === 'neon' ? 'Neon' : 'Foto Real'}
                        </span>
                        {data.packStyle === pack && <Check size={16} style={{ color: data.accentColor }} />}
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {/* STEP 4 — Cor destaque */}
              {step === 4 && (
                <div className="space-y-4">
                  <p className="text-xs mb-2" style={{ color: 'var(--text-faint)' }}>Escolha a cor que representa sua marca</p>
                  <div className="grid grid-cols-3 gap-3">
                    {ACCENT_COLORS.map(c => (
                      <button
                        key={c.value}
                        onClick={() => update({ accentColor: c.value })}
                        className="p-4 rounded-xl flex flex-col items-center gap-2 transition-all"
                        style={{
                          background: data.accentColor === c.value ? `${c.value}20` : 'rgba(255,255,255,0.03)',
                          border: `2px solid ${data.accentColor === c.value ? c.value : 'rgba(255,255,255,0.06)'}`,
                        }}
                      >
                        <div className="w-10 h-10 rounded-full" style={{ background: c.value }} />
                        <span className="text-xs" style={{ color: data.accentColor === c.value ? c.value : 'var(--text-faint)' }}>{c.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* STEP 5 — Horários (Entrega 3, Bloco 1.4 — mesmo editor usado em Configurações) */}
              {step === 5 && (
                <WeeklyAvailabilityEditor
                  mode="general"
                  days={ONBOARDING_DEFAULT_AVAILABILITY}
                  hideSaveButton
                  onSave={() => {}}
                  onChange={days => update({ availabilityDays: days })}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Footer */}
        <div className="p-5 pt-0 flex gap-3">
          {step > 0 && (
            <button
              onClick={() => setStep(s => s - 1)}
              className="flex items-center gap-1.5 px-4 py-3 rounded-xl text-sm font-medium transition-all hover:bg-white/5"
              style={{ color: 'var(--text-muted)', border: '1px solid rgba(255,255,255,0.06)' }}
            >
              <ChevronLeft size={16} /> Voltar
            </button>
          )}
          <button
            onClick={step === STEPS.length - 1 ? handleFinish : () => setStep(s => s + 1)}
            disabled={!canNext() || saving}
            className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold uppercase tracking-wider transition-all disabled:opacity-40"
            style={{ background: data.accentColor, color: '#0a0a0a' }}
          >
            {saving ? (
              <div className="w-4 h-4 border-2 border-t-transparent rounded-full animate-spin" style={{ borderColor: '#0a0a0a', borderTopColor: 'transparent' }} />
            ) : step === STEPS.length - 1 ? (
              <><Check size={16} /> Criar minha página</>
            ) : (
              <>Próximo <ChevronRight size={16} /></>
            )}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
