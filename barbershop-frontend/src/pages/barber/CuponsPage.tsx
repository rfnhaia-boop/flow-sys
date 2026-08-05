import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Ticket, Plus, AlertCircle, ChevronDown, Zap, Repeat } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { couponsApi } from '../../api/services';
import type { CreateCouponInput } from '../../api/services';
import { api } from '../../api/client';
import toast from 'react-hot-toast';
import { LoyaltyPlansTab } from './LoyaltyPlansTab';

interface GeneratedCoupon {
  id: string;
  title: string;
  subtitle: string;
  code: string;
  discountType: 'FREE' | '10%' | '20%' | '50%' | 'CUSTOM';
  customValue?: string;
  colorTheme: 'orange' | 'cyan' | 'gold' | 'pink';
  targetBarberId: string;
  targetBarberName: string;
  createdAt: string;
}

const QUICK_TEMPLATES = [
  { id: 't1', label: '1º Corte Grátis', title: '1º Corte Grátis', subtitle: 'Apenas primeira reserva no app', discountType: 'FREE', colorTheme: 'cyan', codePrefix: 'FREE' },
  { id: 't2', label: 'Segunda do Degradê', title: 'Segunda do Degradê', subtitle: '20% OFF em qualquer corte', discountType: '20%', colorTheme: 'orange', codePrefix: 'SEG20' },
  { id: 't3', label: 'VIP Fidelidade', title: 'Cliente VIP', subtitle: 'Benefícios e prioridade na fila', discountType: 'CUSTOM', customValue: 'VIP', colorTheme: 'gold', codePrefix: 'VIP' },
];

function CustomSelect({ value, onChange, options, label }: { value: string, onChange: (v: string) => void, options: {value: string, label: string}[], label: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const selectedLabel = options.find(o => o.value === value)?.label || '';

  // A lista abre "absolute" presa no botão, mas sem isso ela fica aberta enquanto o usuário
  // rola a página — aí perde a referência visual de qual campo ela pertence. Fechar no scroll
  // trava esse comportamento.
  useEffect(() => {
    if (!isOpen) return;
    const close = () => setIsOpen(false);
    window.addEventListener('scroll', close, true);
    return () => window.removeEventListener('scroll', close, true);
  }, [isOpen]);

  return (
    <div className={`relative group ${isOpen ? 'z-[60]' : 'z-10'}`}>
      <label className="block text-[10px] text-zinc-400 font-extrabold uppercase tracking-wider mb-2">{label}</label>
      <div className="absolute -inset-0.5 bg-gradient-to-r from-[#ff6b00] to-[#ff4500] rounded-xl blur opacity-0 group-focus-within:opacity-30 transition duration-500" />
      <div className="relative">
        <button 
          type="button" 
          onClick={() => setIsOpen(!isOpen)} 
          className="w-full flex items-center justify-between bg-zinc-950/90 backdrop-blur-xl border border-zinc-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#ff6b00] transition-colors shadow-inner"
        >
          {selectedLabel}
          <ChevronDown size={16} className={`transition-transform duration-300 text-zinc-400 ${isOpen ? 'rotate-180 text-[#ff6b00]' : ''}`} />
        </button>
        <AnimatePresence>
          {isOpen && (
            <motion.div 
              initial={{ opacity: 0, y: -10, scale: 0.95 }} 
              animate={{ opacity: 1, y: 0, scale: 1 }} 
              exit={{ opacity: 0, y: -10, scale: 0.95 }} 
              transition={{ duration: 0.15 }}
              className="absolute z-50 w-full mt-2 bg-zinc-900 border border-zinc-700 rounded-xl shadow-2xl overflow-hidden backdrop-blur-3xl"
            >
              {options.map(opt => (
                <div 
                  key={opt.value} 
                  onClick={() => { onChange(opt.value); setIsOpen(false); }}
                  className={`px-4 py-3 text-sm cursor-pointer transition-colors ${value === opt.value ? 'bg-[#ff6b00]/20 text-[#ff6b00] font-bold' : 'text-zinc-300 hover:bg-zinc-800 hover:text-white'}`}
                >
                  {opt.label}
                </div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export function CuponsPage() {
  const [activeTab, setActiveTab] = useState<'coupons' | 'loyalty'>('coupons');
  const queryClient = useQueryClient();

  const { data: activeCoupons } = useQuery({
    queryKey: ['active-coupons'],
    queryFn: () => couponsApi.getActive(),
  });

  const { data: myProfile } = useQuery({
    queryKey: ['my-barber-profile-coupons'],
    queryFn: () => api.get('/barbers/me').then(r => r.data),
  });
  const myServices: { id: string; name: string }[] = myProfile?.services || [];
  const [targetServiceId, setTargetServiceId] = useState<string>('all');

  const coupons: GeneratedCoupon[] = (activeCoupons || []).map((c: any) => ({
    id: c.id,
    title: c.title,
    subtitle: c.description,
    code: c.codePrefix,
    discountType: c.discountType === 0 ? `${c.discountValue}%` as any : c.discountType === 1 ? 'CUSTOM' : c.discountType === 2 ? 'FREE' : 'CUSTOM',
    customValue: c.discountType === 1 ? `R$${c.discountValue}` : c.discountType === 3 ? 'VIP' : undefined,
    colorTheme: c.colorTheme || 'orange',
    targetBarberId: c.targetBarberId || 'all',
    targetBarberName: c.targetBarberName || 'Todas as Barbearias',
    createdAt: c.createdAt,
  }));

  // Form States
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState<'FREE' | '10%' | '20%' | '50%' | 'CUSTOM'>('10%');
  const [customValue, setCustomValue] = useState('');
  const [colorTheme, setColorTheme] = useState<'orange' | 'cyan' | 'gold' | 'pink'>('orange');
  const [totalLimit, setTotalLimit] = useState<string>('unlimited');

  const handleGenerateCode = () => {
    const randomHex = Math.random().toString(36).substring(2, 6).toUpperCase();
    const prefix = discountType === 'FREE' ? 'FREE' : discountType === 'CUSTOM' ? 'OFF' : discountType.replace('%', '');
    setCode(`FLOW-${prefix}-${randomHex}`);
  };

  const createMutation = useMutation({
    mutationFn: (dto: CreateCouponInput) => couponsApi.create(dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['active-coupons'] });
      toast.success('Cupom gerado e ativado com sucesso!');
      setTitle('');
      setSubtitle('');
      setCode('');
      setCustomValue('');
      setTargetServiceId('all');
      setTotalLimit('unlimited');
    },
    onError: () => toast.error('Erro ao criar cupom.'),
  });

  const handleCreateCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !subtitle || !code) {
      toast.error('Preencha todos os campos obrigatórios!');
      return;
    }

    const mapDiscount = (): Pick<CreateCouponInput, 'discountType' | 'discountValue'> => {
      if (discountType === 'FREE') return { discountType: 2, discountValue: 0 };
      if (discountType === 'CUSTOM') {
        const num = parseFloat(customValue.replace(/[^\d.]/g, '')) || 0;
        return { discountType: customValue.toLowerCase().includes('vip') ? 3 : 1, discountValue: num };
      }
      return { discountType: 0, discountValue: parseFloat(discountType) };
    };

    const { discountType: dt, discountValue: dv } = mapDiscount();

    createMutation.mutate({
      title,
      description: subtitle,
      rulesText: subtitle,
      discountType: dt,
      discountValue: dv,
      codePrefix: code.toUpperCase().replace(/\s+/g, ''),
      colorTheme,
      totalLimit: totalLimit === 'unlimited' ? null : parseInt(totalLimit),
      targetServiceId: targetServiceId === 'all' ? null : targetServiceId,
    });
  };

  const handleDeleteCoupon = (_id: string) => {
    toast.error('Remoção disponível em breve.');
  };

  const applyTemplate = (t: any) => {
    setTitle(t.title);
    setSubtitle(t.subtitle);
    setDiscountType(t.discountType);
    if (t.customValue) setCustomValue(t.customValue);
    setColorTheme(t.colorTheme);
    const randomHex = Math.random().toString(36).substring(2, 6).toUpperCase();
    setCode(`${t.codePrefix}-${randomHex}`);
    toast.success('Template aplicado!');
  };

  // Preview Styling variables
  const accentColor = colorTheme === 'orange' ? '#ff6b00' : colorTheme === 'cyan' ? '#00D5FF' : colorTheme === 'gold' ? '#c9a35a' : '#ec4899';
  const glowShadow = colorTheme === 'orange' 
    ? 'shadow-[0_0_15px_rgba(255,107,0,0.2)]' 
    : colorTheme === 'cyan' 
      ? 'shadow-[0_0_15px_rgba(0,213,255,0.15)]' 
      : colorTheme === 'gold' 
        ? 'shadow-[0_0_15px_rgba(201,163,90,0.15)]' 
        : 'shadow-[0_0_15px_rgba(236,72,153,0.15)]';
  const discountLabel = discountType === 'CUSTOM' ? customValue || 'OFF' : discountType;

  return (
    <div className="min-h-screen pt-20 pb-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-[#ff6b00]/10 border border-[#ff6b00]/30 flex items-center justify-center text-[#ff6b00]">
            {activeTab === 'coupons' ? <Ticket size={22} /> : <Repeat size={22} />}
          </div>
          <div>
            <h1 className="text-2xl font-black text-white uppercase tracking-wider">Promoções</h1>
            <p className="text-xs text-zinc-400">Cupons avulsos e planos de fidelidade recorrentes para os clientes</p>
          </div>
        </div>

        <div className="flex gap-2 mb-8 border-b border-zinc-800/80">
          <button
            onClick={() => setActiveTab('coupons')}
            className="px-4 py-3 text-xs font-black uppercase tracking-wider transition-colors relative"
            style={{ color: activeTab === 'coupons' ? '#ff6b00' : '#71717a' }}
          >
            Cupons
            {activeTab === 'coupons' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#ff6b00]" />}
          </button>
          <button
            onClick={() => setActiveTab('loyalty')}
            className="px-4 py-3 text-xs font-black uppercase tracking-wider transition-colors relative"
            style={{ color: activeTab === 'loyalty' ? '#ff6b00' : '#71717a' }}
          >
            Programa de Fidelidade
            {activeTab === 'loyalty' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#ff6b00]" />}
          </button>
        </div>

        {activeTab === 'loyalty' ? <LoyaltyPlansTab /> : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* COLUNA ESQUERDA: Form de Criação */}
          <div className="lg:col-span-5 bg-zinc-900/40 border border-zinc-800/80 rounded-3xl p-6 backdrop-blur-md relative z-10">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-md font-bold text-zinc-200 flex items-center gap-2">
                <Plus size={16} className="text-[#ff6b00]" /> Configurar Novo Cupom
              </h2>
            </div>
            
            {/* TEMPLATES RÁPIDOS */}
            <div className="mb-6">
              <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider mb-2 flex items-center gap-1">
                <Zap size={12} className="text-yellow-500" /> Templates Rápidos
              </p>
              <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
                {QUICK_TEMPLATES.map(t => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => applyTemplate(t)}
                    className="whitespace-nowrap px-3 py-1.5 rounded-full border border-zinc-700 bg-zinc-800/50 text-[11px] font-semibold text-zinc-300 hover:text-white hover:border-[#ff6b00] hover:bg-[#ff6b00]/10 transition-colors"
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleCreateCoupon} className="space-y-5">
              <div className="relative group">
                <label className="block text-[10px] text-zinc-400 font-extrabold uppercase tracking-wider mb-2">Título do Cupom</label>
                <div className="absolute -inset-0.5 bg-gradient-to-r from-[#ff6b00] to-[#ff4500] rounded-xl blur opacity-0 group-focus-within:opacity-30 transition duration-500" />
                <input 
                  type="text" 
                  value={title} 
                  onChange={e => setTitle(e.target.value)}
                  placeholder="Ex: 1º Corte Grátis, 15% de Desconto"
                  className="relative w-full bg-zinc-950/80 backdrop-blur-xl border border-zinc-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#ff6b00] transition-colors shadow-inner"
                />
              </div>

              <div className="relative group">
                <label className="block text-[10px] text-zinc-400 font-extrabold uppercase tracking-wider mb-2">Regras / Subtítulo</label>
                <div className="absolute -inset-0.5 bg-gradient-to-r from-[#ff6b00] to-[#ff4500] rounded-xl blur opacity-0 group-focus-within:opacity-30 transition duration-500" />
                <input 
                  type="text" 
                  value={subtitle} 
                  onChange={e => setSubtitle(e.target.value)}
                  placeholder="Ex: Válido de segunda a quarta, Primeira reserva"
                  className="relative w-full bg-zinc-950/80 backdrop-blur-xl border border-zinc-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#ff6b00] transition-colors shadow-inner"
                />
              </div>

              <div className="grid grid-cols-2 gap-5 relative">
                <CustomSelect
                  label="Tipo de Desconto"
                  value={discountType}
                  onChange={(v) => setDiscountType(v as any)}
                  options={[
                    { value: '10%', label: '10% OFF' },
                    { value: '20%', label: '20% OFF' },
                    { value: '50%', label: '50% OFF' },
                    { value: 'FREE', label: 'Corte Grátis' },
                    { value: 'CUSTOM', label: 'Customizado' },
                  ]}
                />

                {discountType === 'CUSTOM' ? (
                  <div className="relative group">
                    <label className="block text-[10px] text-zinc-400 font-extrabold uppercase tracking-wider mb-2">Valor Customizado</label>
                    <div className="absolute -inset-0.5 bg-gradient-to-r from-[#ff6b00] to-[#ff4500] rounded-xl blur opacity-0 group-focus-within:opacity-30 transition duration-500" />
                    <input 
                      type="text" 
                      value={customValue} 
                      onChange={e => setCustomValue(e.target.value)}
                      placeholder="Ex: R$15, VIP" 
                      className="relative w-full bg-zinc-950/80 backdrop-blur-xl border border-zinc-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#ff6b00] transition-colors shadow-inner"
                      required
                    />
                  </div>
                ) : (
                  <CustomSelect
                    label="Tema de Cor"
                    value={colorTheme}
                    onChange={(v) => setColorTheme(v as any)}
                    options={[
                      { value: 'orange', label: 'Laranja (Destaque)' },
                      { value: 'cyan', label: 'Ciano (Moderno)' },
                      { value: 'gold', label: 'Dourado (Premium)' },
                      { value: 'pink', label: 'Rosa (VIP)' },
                    ]}
                  />
                )}
              </div>

              <div className="relative">
                <CustomSelect
                  label="Válido para qual serviço"
                  value={targetServiceId}
                  onChange={setTargetServiceId}
                  options={[
                    { value: 'all', label: 'Todos os serviços' },
                    ...myServices.map(s => ({ value: s.id, label: s.name })),
                  ]}
                />
                {targetServiceId !== 'all' && (
                  <p className="text-[10px] text-zinc-500 mt-2">
                    O desconto só vale sobre o valor desse serviço — se o cliente adicionar outros itens no agendamento, eles não entram no cálculo.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-5 relative">
                <p className="text-xs text-zinc-500">Este cupom vale só na sua barbearia.</p>

                <CustomSelect
                  label="Quantidade Limite"
                  value={totalLimit}
                  onChange={setTotalLimit}
                  options={[
                    { value: 'unlimited', label: 'Ilimitado (Sorteio Infinito)' },
                    { value: '1', label: 'Apenas 1 Cupom' },
                    { value: '5', label: 'Apenas 5 Cupons' },
                    { value: '10', label: 'Apenas 10 Cupons' },
                    { value: '50', label: 'Apenas 50 Cupons' },
                  ]}
                />
              </div>

              <div className="relative group">
                <label className="block text-[10px] text-zinc-400 font-extrabold uppercase tracking-wider mb-2">Código Base</label>
                <div className="absolute -inset-0.5 bg-gradient-to-r from-[#ff6b00] to-[#ff4500] rounded-xl blur opacity-0 group-focus-within:opacity-30 transition duration-500" />
                <div className="relative flex gap-2">
                  <input 
                    type="text" 
                    value={code} 
                    onChange={e => setCode(e.target.value)}
                    placeholder="Ex: QUARTA10"
                    className="flex-1 bg-zinc-950/80 backdrop-blur-xl border border-zinc-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#ff6b00] transition-colors uppercase shadow-inner"
                  />
                  <button 
                    type="button"
                    onClick={handleGenerateCode}
                    className="px-5 bg-zinc-800 border border-zinc-700 hover:bg-zinc-700 text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center shadow-lg"
                  >
                    AUTO
                  </button>
                </div>
              </div>

              <button 
                type="submit"
                className="relative w-full mt-8 group overflow-hidden rounded-2xl cursor-pointer"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-[#ff6b00] to-[#ff4500] group-hover:scale-105 transition-transform duration-500" />
                <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-20 mix-blend-overlay" />
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-[200%] group-hover:translate-x-[200%] transition-transform duration-1000 ease-in-out" />
                <div className="relative flex items-center justify-center gap-2 px-6 py-4 bg-black/10 backdrop-blur-sm border border-white/20 rounded-2xl text-white font-black uppercase tracking-widest text-sm shadow-[0_0_30px_rgba(255,107,0,0.5)]">
                  Gerar e Ativar Cupom
                </div>
              </button>
            </form>
          </div>

          {/* COLUNA DIREITA: Preview em Tempo Real e Lista */}
          <div className="lg:col-span-7 space-y-6">
            {/* Live Preview Card */}
            <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-3xl p-6 backdrop-blur-md">
              <h3 className="text-xs text-zinc-400 font-extrabold uppercase tracking-widest mb-4">Live Preview do Ticket</h3>
              
              <div className="flex justify-center py-4 bg-zinc-950/40 rounded-2xl border border-zinc-900/80">
                <div 
                  className="w-[340px] h-[140px] rounded-2xl relative overflow-hidden flex shadow-2xl"
                  style={{ 
                    background: '#111112',
                    border: `2px solid ${accentColor}`,
                    boxShadow: `0 0 20px ${accentColor}20`
                  }}
                >
                  {/* Cutout Notches matching the parent preview area background */}
                  <div className="absolute -left-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-[#0c0c0e] z-10 border-r-2" style={{ borderColor: accentColor }} />
                  <div className="absolute -right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-[#0c0c0e] z-10 border-l-2" style={{ borderColor: accentColor }} />
                  <div className="absolute -top-2.5 right-[28%] w-5 h-5 rounded-full bg-[#0c0c0e] z-10 border-b-2" style={{ borderColor: accentColor }} />
                  <div className="absolute -bottom-2.5 right-[28%] w-5 h-5 rounded-full bg-[#0c0c0e] z-10 border-t-2" style={{ borderColor: accentColor }} />

                  {/* LADO ESQUERDO: Descrição do Cupom */}
                  <div className="w-[72%] p-4 flex flex-col justify-between relative z-10 pl-5 pr-6">
                    <div className="flex flex-col justify-center">
                      <p className="text-[7px] text-zinc-500 font-extrabold uppercase tracking-widest mb-1">Clube de Vantagens</p>
                      <h4 className="text-xs font-black leading-tight tracking-tight uppercase truncate" style={{ color: accentColor }}>
                        {title || 'Nome do Seu Cupom'}
                      </h4>
                      <p className="text-[9px] text-zinc-400 mt-1 font-semibold leading-tight line-clamp-2">
                        {subtitle || 'Regras de utilização aparecerão aqui'}
                      </p>
                    </div>
                    <span className="text-[7px] text-zinc-500 font-bold uppercase mt-2">Válido para hoje</span>
                  </div>

                  {/* Dashed separator */}
                  <div className="absolute top-0 bottom-0 right-[28%] border-l-2 border-dashed border-zinc-800/60 pointer-events-none" />

                  {/* Absolute Centered Discount Badge (Centered on the dashed line) */}
                  <div className="absolute right-[28%] top-1/2 -translate-y-1/2 translate-x-1/2 w-12 h-12 rounded-full flex flex-col items-center justify-center border-2 z-30" 
                    style={{ 
                      background: '#111112', 
                      borderColor: accentColor,
                      boxShadow: `0 0 10px ${accentColor}30`
                    }}
                  >
                    <span className="text-[9px] text-white font-black leading-none">{discountLabel || '10%'}</span>
                    <span className="text-[6px] text-center uppercase tracking-wider leading-none mt-0.5" style={{ color: accentColor }}>
                      OFF
                    </span>
                  </div>

                  {/* LADO DIREITO: Canhoto / Código de Barras */}
                  <div className="w-[28%] p-4 flex flex-col justify-between items-center relative z-10 pl-5 pr-3">
                    <div>
                      <span className="text-[7px] text-zinc-500 font-mono tracking-widest font-bold">FLOW CODE</span>
                      
                      {/* Barcode Simulado */}
                      <div className="flex items-stretch h-6 gap-[1.5px] my-1 opacity-70 justify-center">
                        <div className="w-[1.5px] h-full bg-zinc-400" />
                        <div className="w-[0.8px] h-full bg-zinc-400" />
                        <div className="w-[2px] h-full bg-zinc-400" />
                        <div className="w-[0.8px] h-full bg-zinc-400" />
                        <div className="w-[1.5px] h-full bg-zinc-400" />
                        <div className="w-[3px] h-full bg-zinc-400" />
                        <div className="w-[0.8px] h-full bg-zinc-400" />
                        <div className="w-[1.5px] h-full bg-zinc-400" />
                      </div>
                    </div>
                    
                    <div className="w-full">
                      <div className="w-full py-1 bg-black border border-white text-[8px] font-mono font-black tracking-widest text-white text-center rounded">
                        {code.toUpperCase() || 'CÓDIGO'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* List of Active Coupons */}
            <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-3xl p-6 backdrop-blur-md">
              <h3 className="text-xs text-zinc-400 font-extrabold uppercase tracking-widest mb-4">Cupons Ativos ({coupons.length})</h3>
              
              {coupons.length === 0 ? (
                <div className="text-center py-8 text-zinc-500 flex flex-col items-center justify-center gap-2">
                  <AlertCircle size={28} className="opacity-40" />
                  <p className="text-xs font-semibold">Nenhum cupom gerado por você ainda.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[380px] overflow-y-auto pr-1">
                  {coupons.map(c => {
                    const col = c.colorTheme === 'orange' ? '#ff6b00' : c.colorTheme === 'cyan' ? '#00D5FF' : c.colorTheme === 'gold' ? '#c9a35a' : '#ec4899';
                    const discountLabel = c.discountType === 'CUSTOM' ? c.customValue || 'OFF' : c.discountType === 'FREE' ? 'Grátis' : c.discountType;
                    const valuePart = discountLabel.replace(/off/i, '').trim();
                    const typePart = c.discountType === 'FREE' ? 'Serviço' : (discountLabel.toLowerCase().includes('off') || discountLabel.includes('%') ? 'OFF' : 'CUPOM');
                    const codeLabel = c.code || 'CÓDIGO';

                    return (
                      <div key={c.id} className="relative rounded-2xl border flex items-stretch overflow-hidden min-h-[140px] transition-all hover:scale-[1.01] shadow-2xl" 
                        style={{ 
                          background: '#111112',
                          borderWidth: '2px',
                          borderColor: col, 
                          boxShadow: `0 0 12px ${col}15`
                        }}
                      >
                        {/* Cutout Notches matching the card preview area background */}
                        <div className="absolute -left-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-[#0c0c0e] z-10 border-r-2" style={{ borderColor: col }} />
                        <div className="absolute -right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-[#0c0c0e] z-10 border-l-2" style={{ borderColor: col }} />
                        <div className="absolute -top-2.5 right-[28%] w-5 h-5 rounded-full bg-[#0c0c0e] z-10 border-b-2" style={{ borderColor: col }} />
                        <div className="absolute -bottom-2.5 right-[28%] w-5 h-5 rounded-full bg-[#0c0c0e] z-10 border-t-2" style={{ borderColor: col }} />

                        {/* Left Side */}
                        <div className="w-[72%] p-4 flex flex-col justify-between min-w-0 z-20">
                          <div>
                            <span className="text-[7px] text-zinc-500 font-extrabold uppercase tracking-widest mb-1">Clube de Vantagens</span>
                            <h4 className="text-xs font-black leading-tight tracking-tight uppercase truncate" style={{ color: col }}>
                              {c.title}
                            </h4>
                            <p className="text-[9px] text-zinc-400 mt-1 font-semibold leading-tight line-clamp-2">
                              {c.subtitle || 'Regras de utilização aparecerão aqui'}
                            </p>
                          </div>
                          <span className="text-[7px] text-zinc-550 font-bold uppercase mt-2">Destino: {c.targetBarberName || 'Barbearia'}</span>
                        </div>

                        {/* Dashed separator */}
                        <div className="absolute top-0 bottom-0 right-[28%] border-l-2 border-dashed border-zinc-800/60 pointer-events-none" />

                        {/* Absolute Centered Discount Badge (Centered on the dashed line) */}
                        <div className="absolute right-[28%] top-1/2 -translate-y-1/2 translate-x-1/2 w-12 h-12 rounded-full flex flex-col items-center justify-center border-2 z-30" 
                          style={{ 
                            background: '#111112', 
                            borderColor: col,
                            boxShadow: `0 0 10px ${col}30`
                          }}
                        >
                          <span className="text-[9px] text-white font-black leading-none">{valuePart}</span>
                          <span className="text-[6px] text-center uppercase tracking-wider leading-none mt-0.5" style={{ color: col }}>
                            {typePart}
                          </span>
                        </div>

                        {/* Right Side */}
                        <div className="w-[28%] p-4 flex flex-col justify-between items-center relative z-10 pl-5 pr-3">
                          <div className="w-full">
                            <span className="text-[7px] text-zinc-500 font-mono tracking-widest font-bold">FLOW CODE</span>
                            
                            {/* Barcode Simulado */}
                            <div className="flex items-stretch h-6 gap-[1.5px] my-1 opacity-70 justify-center">
                              <div className="w-[1.5px] h-full bg-zinc-400" />
                              <div className="w-[0.8px] h-full bg-zinc-400" />
                              <div className="w-[2px] h-full bg-zinc-400" />
                              <div className="w-[0.8px] h-full bg-zinc-400" />
                              <div className="w-[1.5px] h-full bg-zinc-400" />
                            </div>
                          </div>
                          
                          <div className="w-full flex flex-col gap-1">
                            <div className="w-full py-0.5 bg-black border border-white text-[8px] font-mono font-black tracking-widest text-white text-center rounded">
                              {codeLabel.toUpperCase()}
                            </div>
                            <button 
                              onClick={() => handleDeleteCoupon(c.id)}
                              className="w-full py-0.5 hover:bg-red-500/10 text-zinc-550 hover:text-red-500 rounded text-[8px] font-black uppercase tracking-wider transition-all flex items-center justify-center gap-0.5"
                              title="Remover Cupom"
                            >
                              Excluir
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
        )}
      </div>
    </div>
  );
}