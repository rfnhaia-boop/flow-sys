import { useState } from 'react';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ChevronLeft, CheckCircle, Clock, Calendar as CalendarIcon, User, Loader2, AlertCircle, Scissors, Star, ImageIcon, MapPin, Ticket, Repeat } from 'lucide-react';
import { GlassButton } from './ui/glass-button';
import { format, addDays, startOfToday } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { barbersApi, appointmentsApi, postsApi, upsellsApi, professionalsApi, couponsApi, loyaltyApi } from '../api/services';
import type { UpsellItem, ProfessionalItem, UserCouponItem } from '../api/services';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';
import type { BarberPhoto, BarberProfile, Post, Service, TimeSlot } from '../types';
import { useNavigate } from 'react-router-dom';
import { AuthPopup } from './auth/AuthPopup';

type Step = 'service' | 'barber' | 'datetime' | 'confirm' | 'success';
type DisplayTimeSlot = TimeSlot & { time: string };

const BOOKING_STEPS: Step[] = ['service', 'barber', 'datetime', 'confirm'];

function StepDots({ step, themeAccent }: { step: Step; themeAccent: string }) {
  const current = BOOKING_STEPS.indexOf(step);

  return (
    <div className="flex items-center justify-center gap-2 pt-2 pb-4">
      {BOOKING_STEPS.map((bookingStep, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <div key={bookingStep} className="flex items-center gap-2">
            <motion.div
              animate={{ width: active ? 28 : 8, opacity: done || active ? 1 : 0.2 }}
              className="h-1.5 rounded-full"
              style={{ background: done || active ? themeAccent : 'rgba(255,255,255,0.3)' }}
            />
          </div>
        );
      })}
    </div>
  );
}

function isErrorPayload(value: unknown): value is { message?: unknown; title?: unknown } {
  return typeof value === 'object' && value !== null;
}

// Estado de erro genérico pras consultas essenciais do fluxo — nunca deixa "erro de rede"
// parecer "lista vazia". `onRetry` reusa o refetch da própria query (React Query), sem lógica nova.
function ErrorState({ message, onRetry, compact = false }: { message: string; onRetry?: () => void; compact?: boolean }) {
  return (
    <div className={`text-center ${compact ? 'py-6' : 'py-16'}`}>
      <AlertCircle size={compact ? 20 : 28} className="text-red-500/70 mx-auto mb-3" />
      <p className="text-sm text-zinc-400 font-medium">{message}</p>
      {onRetry && (
        <button
          onClick={() => onRetry()}
          className="mt-3 text-[11px] font-bold uppercase tracking-widest px-4 py-2 rounded-lg bg-white/[0.04] border border-white/[0.08] text-zinc-300 hover:text-white transition-colors"
        >
          Tentar novamente
        </button>
      )}
    </div>
  );
}

interface BookingFlowModalProps {
  isOpen: boolean;
  onClose: () => void;
  barberInfo: BarberProfile;
  initialServiceId?: string | null;
  themeAccent: string;
  themeAccentRgb: string;
  onViewAppointments?: () => void;
}

export function BookingFlowModal(props: BookingFlowModalProps) {
  if (!props.isOpen) return null;

  return <BookingFlowModalContent key={`${props.barberInfo.id}:${props.initialServiceId ?? ''}`} {...props} />;
}

function BookingFlowModalContent({ isOpen, onClose, barberInfo, initialServiceId, themeAccent, themeAccentRgb, onViewAppointments }: BookingFlowModalProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [step, setStep] = useState<Step>(initialServiceId ? 'barber' : 'service');
  const [showAuthPopup, setShowAuthPopup] = useState(false);
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(initialServiceId || null);
  const [selectedBarberId] = useState<string | null>(barberInfo.id);
  const [selectedProfessionalId, setSelectedProfessionalId] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [selectedUpsells, setSelectedUpsells] = useState<Set<string>>(new Set());
  const [selectedUserCouponId, setSelectedUserCouponId] = useState<string | null>(null);
  const [selectedLoyaltySubscriptionId, setSelectedLoyaltySubscriptionId] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  const today = startOfToday();
  const dates = Array.from({ length: 14 }).map((_, i) => addDays(today, i));
  const [selectedDate, setSelectedDate] = useState<Date>(today);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);

  const { data: services, isLoading: loadingServices, isError: servicesError, refetch: refetchServices } = useQuery<Service[]>({
    queryKey: ['barber-services', barberInfo?.id],
    queryFn: () => barbersApi.getServices(barberInfo.id),
    enabled: !!barberInfo?.id,
  });

  const { data: barberPosts } = useQuery({
    queryKey: ['barber-posts', barberInfo?.id],
    queryFn: () => postsApi.getBarberPosts(barberInfo.id),
    enabled: !!barberInfo?.id,
  });

  const { data: upsells, isError: upsellsError, refetch: refetchUpsells } = useQuery({
    queryKey: ['barber-upsells', barberInfo?.id],
    queryFn: () => upsellsApi.getByBarber(barberInfo.id),
    enabled: !!barberInfo?.id,
  });

  const { data: professionals, isError: professionalsError, refetch: refetchProfessionals } = useQuery({
    queryKey: ['barber-professionals', barberInfo?.id, selectedServiceId],
    queryFn: () => professionalsApi.getByBarber(barberInfo.id, selectedServiceId ?? undefined),
    enabled: !!barberInfo?.id,
  });

  const { data: myCoupons } = useQuery({
    queryKey: ['my-coupons'],
    queryFn: () => couponsApi.getMyCoupons(),
    enabled: !!user,
  });

  const applicableCoupons = (myCoupons || []).filter(
    (uc: UserCouponItem) => uc.status === 0 && (!uc.coupon.targetBarberId || uc.coupon.targetBarberId === barberInfo?.id)
      // Cupom travado num serviço específico só aparece como opção quando o cliente escolheu
      // exatamente esse serviço — evita aplicar "corte grátis" em outro serviço maior sem querer.
      && (!uc.coupon.targetServiceId || uc.coupon.targetServiceId === selectedServiceId)
  );

  const { data: myLoyaltySubscriptions } = useQuery({
    queryKey: ['loyalty-my-subscriptions'],
    queryFn: () => loyaltyApi.getMySubscriptions(),
    enabled: !!user,
  });

  const { data: barberLoyaltyPlans } = useQuery({
    queryKey: ['loyalty-public-plans', barberInfo?.id],
    queryFn: () => loyaltyApi.getPublicPlans(barberInfo.id),
    enabled: !!barberInfo?.id,
  });

  // Assinatura ativa do cliente com essa barbearia, com saldo de cortes e cujo plano cobre o
  // serviço escolhido — mutuamente exclusivo com cupom (o cliente usa um ou outro no agendamento).
  const applicableLoyaltySubscription = (myLoyaltySubscriptions || []).find(s => {
    if (s.barberProfileId !== barberInfo?.id || s.status !== 'Active') return false;
    if (s.cutsPerMonth != null && (s.cutsRemainingThisPeriod ?? 0) <= 0) return false;
    const plan = (barberLoyaltyPlans || []).find(p => p.id === s.loyaltyPlanId);
    if (!plan) return false;
    return !selectedServiceId || plan.eligibleServiceIds.includes(selectedServiceId);
  });

  const selectedProfessional = professionals?.find(p => p.id === selectedProfessionalId);

  const { data: professionalPhotos } = useQuery({
    queryKey: ['professional-photos', selectedProfessionalId],
    queryFn: () => professionalsApi.getPhotos(selectedProfessionalId!),
    enabled: !!selectedProfessionalId,
  });

  const targetBarberId = selectedBarberId || barberInfo?.id;

  const { data: slots, isLoading: loadingSlots, isError: slotsError, refetch: refetchSlots } = useQuery({
    queryKey: ['slots', targetBarberId, selectedServiceId, selectedProfessionalId, format(selectedDate, 'yyyy-MM-dd')],
    queryFn: () => appointmentsApi.getSlots(targetBarberId!, selectedServiceId!, format(selectedDate, 'yyyy-MM-dd'), selectedProfessionalId || undefined),
    enabled: !!targetBarberId && !!selectedServiceId && step === 'datetime',
  });

  const createMutation = useMutation({
    mutationFn: (data: { barberProfileId: string; serviceId: string; scheduledAt: string; notes?: string; upsellIds?: string[]; professionalId?: string; userCouponId?: string; loyaltySubscriptionId?: string }) =>
      appointmentsApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['my-appointments'] });
      setConfirmError(null);
      setStep('success');
    },
    onError: (err: unknown) => {
      let msg = 'Erro ao criar agendamento.';
      if (axios.isAxiosError<unknown>(err)) {
        const raw = err.response?.data;
        if (typeof raw === 'string') msg = raw;
        else if (isErrorPayload(raw) && typeof raw.message === 'string') msg = raw.message;
        else if (isErrorPayload(raw) && typeof raw.title === 'string') msg = raw.title;
        else if (err.response?.status === 403) msg = 'Esta conta está logada como profissional/dono, não como cliente. Saia e entre com uma conta de cliente pra conseguir agendar.';
        else if (err.response?.status === 401) msg = 'Sessão expirada. Faça login novamente.';
      }
      setConfirmError(msg);
      toast.error(msg, { duration: 7000 });
    },
  });

  if (!isOpen || !barberInfo) return null;

  const selectedService = services?.find((service) => service.id === selectedServiceId);
  const portfolioPhotos = [
    ...(barberInfo.photos || []).map((photo: BarberPhoto) => ({ url: photo.url, caption: photo.description })),
    ...(barberPosts || []).flatMap((p: Post) => (p.photoUrls || []).map(url => ({ url, caption: p.caption }))),
  ];

  const availableSlots: DisplayTimeSlot[] = (slots || []).filter((slot) => slot.isAvailable).map((slot) => ({
    ...slot,
    time: slot.dateTime,
  }));
  const morningSlots = availableSlots.filter((slot) => new Date(slot.time).getHours() < 12);
  const afternoonSlots = availableSlots.filter((slot) => { const hour = new Date(slot.time).getHours(); return hour >= 12 && hour < 18; });
  const eveningSlots = availableSlots.filter((slot) => new Date(slot.time).getHours() >= 18);

  const formatSlotTime = (time: string) => format(new Date(time), 'HH:mm');

  const handleConfirm = () => {
    if (!user) {
      setShowAuthPopup(true);
      return;
    }
    if (user.userType !== 'Client') {
      const msg = 'Esta conta está logada como profissional/dono, não como cliente. Saia e entre com uma conta de cliente pra conseguir agendar.';
      setConfirmError(msg);
      toast.error(msg, { duration: 7000 });
      return;
    }
    if (!selectedServiceId || !selectedTime) return;

    const isMock = ['1', '2', '3', '4', 'preview'].includes(targetBarberId || '');
    if (isMock) {
      setStep('success');
      toast.success('Agendamento realizado com sucesso!');
      return;
    }

    createMutation.mutate({
      barberProfileId: targetBarberId!,
      serviceId: selectedServiceId,
      scheduledAt: selectedTime,
      notes: notes || undefined,
      upsellIds: selectedUpsells.size > 0 ? Array.from(selectedUpsells).filter(id => !id.startsWith('fallback-')) : undefined,
      professionalId: selectedProfessionalId || undefined,
      userCouponId: selectedLoyaltySubscriptionId ? undefined : (selectedUserCouponId || undefined),
      loyaltySubscriptionId: selectedLoyaltySubscriptionId || undefined,
    });
  };

  const defaultFallbackUpsells: UpsellItem[] = [
    {
      id: 'fallback-pomada-1',
      name: 'Pomada Matte Premium (Alta Fixação)',
      description: 'Finalizador com acabamento fosco e fixação prolongada.',
      originalPrice: 45.00,
      finalPrice: 35.00,
      discountPercent: 22,
      itemType: 'Product',
      imageUrl: 'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?auto=format&fit=crop&w=400&q=80',
      sortOrder: 0,
    },
    {
      id: 'fallback-barba-express',
      name: 'Design de Barba Express + Toalha Quente',
      description: 'Alinhamento com navalha e hidratação profunda de fios.',
      originalPrice: 35.00,
      finalPrice: 25.00,
      discountPercent: 28,
      itemType: 'Service',
      imageUrl: 'https://images.unsplash.com/photo-1621605815971-fbc98d665033?auto=format&fit=crop&w=400&q=80',
      sortOrder: 1,
    }
  ];

  const displayUpsells = (upsells && upsells.length > 0) ? upsells : defaultFallbackUpsells;

  const toggleUpsell = (id: string) => {
    setSelectedUpsells(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const upsellTotal = displayUpsells
    .filter((u: UpsellItem) => selectedUpsells.has(u.id))
    .reduce((sum: number, u: UpsellItem) => sum + u.finalPrice, 0);

  const grandTotal = Number(selectedService?.price || 0) + upsellTotal;

  const selectedUserCoupon = applicableCoupons.find((uc: UserCouponItem) => uc.id === selectedUserCouponId);
  const couponDiscount = selectedUserCoupon ? (() => {
    const c = selectedUserCoupon.coupon;
    // Cupom travado num serviço específico incide só sobre o preço daquele serviço, não sobre
    // o total com upsells — senão "corte grátis" zerava o carrinho inteiro.
    const eligibleAmount = c.targetServiceId ? Number(selectedService?.price || 0) : grandTotal;
    const raw = c.discountType === 0 ? Math.round(eligibleAmount * (c.discountValue / 100) * 100) / 100
      : c.discountType === 2 ? Number(selectedService?.price || 0)
      : c.discountValue;
    return Math.min(raw, grandTotal);
  })() : 0;
  // Corte coberto pela assinatura de fidelidade some da conta, mas upsells adicionados no
  // checkout continuam sendo cobrados normalmente do cliente.
  const finalTotal = selectedLoyaltySubscriptionId ? upsellTotal : grandTotal - couponDiscount;

  const formatDiscount = (c: UserCouponItem['coupon']) =>
    c.discountType === 0 ? `-${c.discountValue.toFixed(0)}%`
      : c.discountType === 2 ? 'Serviço grátis'
      : `-R$ ${c.discountValue.toFixed(2)}`;

  const grad = `linear-gradient(135deg, ${themeAccent}, rgba(${themeAccentRgb}, 0.8))`;
  const btnStyle = (on: boolean) => ({
    background: on ? grad : 'rgba(255,255,255,0.03)',
    color: on ? '#000' : '#555',
    border: 'none',
  } as React.CSSProperties);

  const handleBack = () => {
    const idx = BOOKING_STEPS.indexOf(step);
    if (idx > 0) setStep(BOOKING_STEPS[idx - 1]);
  };

  const stepLabels: Record<Step, string> = {
    service: 'Serviço',
    barber: 'Profissional',
    datetime: 'Horário',
    confirm: 'Confirmar',
    success: '',
  };

  const cssVars = { '--accent-rgb': themeAccentRgb } as React.CSSProperties;

  // ─── STEP 1: SERVICES ───
  const renderService = () => (
    <motion.div key="service" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto px-5 pb-5 space-y-3">
        <div className="text-center mb-4">
          <h3 className="text-lg font-bold text-white">Escolha o Serviço</h3>
          <p className="text-[11px] text-zinc-500 mt-1">Selecione o que deseja</p>
        </div>

        {loadingServices ? (
          <div className="flex items-center justify-center py-20"><Loader2 className="animate-spin" size={24} style={{ color: themeAccent }} /></div>
        ) : servicesError ? (
          <ErrorState message="Não foi possível carregar os serviços." onRetry={refetchServices} />
        ) : !services?.length ? (
          <div className="text-center py-20 text-zinc-600 text-sm">Nenhum serviço cadastrado.</div>
        ) : (
          <div className="space-y-2.5">
            {services.map((s) => {
              const active = selectedServiceId === s.id;
              return (
                <motion.div
                  key={s.id}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => { setSelectedServiceId(s.id); setSelectedTime(null); }}
                  className={`glass-service-card ${active ? 'selected' : ''}`}
                  style={cssVars}
                >
                  <div className="flex items-center gap-3.5 p-3.5">
                    <div className="w-[72px] h-[72px] rounded-xl overflow-hidden flex-shrink-0 border border-white/[0.06]">
                      {s.imageUrl ? (
                        <img src={s.imageUrl} alt={s.name} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full bg-zinc-900 flex items-center justify-center">
                          <Scissors size={20} className="text-zinc-700" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-bold text-white text-[15px] truncate">{s.name}</h4>
                      {s.description && <p className="text-[11px] text-zinc-500 mt-0.5 line-clamp-1">{s.description}</p>}
                      <div className="flex items-center gap-3 mt-2">
                        <span className="text-sm font-black" style={{ color: themeAccent }}>R$ {Number(s.price).toFixed(2)}</span>
                        <span className="text-[10px] text-zinc-500 flex items-center gap-1 bg-white/[0.04] px-2 py-0.5 rounded-full">
                          <Clock size={9} />{s.durationMinutes}min
                        </span>
                      </div>
                    </div>
                    <div className="w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all"
                      style={{ borderColor: active ? themeAccent : 'rgba(255,255,255,0.12)' }}>
                      {active && <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="w-2.5 h-2.5 rounded-full" style={{ background: themeAccent }} />}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
      <div className="p-4 border-t border-white/[0.04]">
        <GlassButton disabled={!selectedServiceId} onClick={() => setStep('barber')} size="default" className="w-full btn-magnetic" style={btnStyle(!!selectedServiceId)} contentClassName="flex items-center justify-center font-black uppercase tracking-widest w-full text-xs">
          Escolher Profissional
        </GlassButton>
      </div>
    </motion.div>
  );

  // ─── STEP 2: BARBER ───
  const renderBarber = () => {
    const b = barberInfo;

    return (
      <motion.div key="barber" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} className="flex flex-col h-full">
        <div className="flex-1 overflow-y-auto px-5 pb-5" style={{ scrollbarWidth: 'none' }}>
          <div className="text-center mb-5">
            <span className="text-[8px] font-black uppercase tracking-[0.3em]" style={{ color: themeAccent }}>Equipe do Salão</span>
            <h3 className="text-lg font-black text-white uppercase tracking-wider mt-0.5 font-display" style={{ fontFamily: 'var(--font-display), Outfit, sans-serif' }}>
              Escolha o Profissional
            </h3>
            <p className="text-[10px] text-zinc-500 mt-1">Conheça quem vai te atender</p>
          </div>

          {/* Erro ao carregar profissionais */}
          {professionalsError && (
            <div className="mb-4">
              <ErrorState message="Não foi possível carregar os profissionais." onRetry={refetchProfessionals} compact />
            </div>
          )}

          {/* Seleção de profissional individual (quando a barbearia tem equipe cadastrada) */}
          {!professionalsError && professionals && professionals.length > 0 && (
            <div className="mb-5">
              <div className="flex items-center gap-1.5 mb-3">
                <User size={11} style={{ color: themeAccent }} />
                <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500">Com quem você quer cortar?</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => { setSelectedProfessionalId(null); setSelectedTime(null); }}
                  className={`relative flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all z-10 border-none bg-transparent cursor-pointer ${!selectedProfessionalId ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
                >
                  {!selectedProfessionalId && (
                    <motion.div
                      layoutId="profActiveIndicator"
                      className="absolute inset-0 rounded-xl -z-10 shadow-lg"
                      style={{
                        background: `rgba(${themeAccentRgb}, 0.18)`,
                        border: `1px solid ${themeAccent}`,
                        boxShadow: `0 4px 15px rgba(${themeAccentRgb}, 0.25)`
                      }}
                      transition={{ type: 'spring', damping: 22, stiffness: 240 }}
                    />
                  )}
                  Sem preferência
                </button>

                {professionals.map((p: ProfessionalItem) => {
                  const active = selectedProfessionalId === p.id;
                  return (
                    <button
                      key={p.id}
                      onClick={() => { setSelectedProfessionalId(p.id); setSelectedTime(null); }}
                      className={`relative flex items-center gap-2 pl-2.5 pr-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all z-10 border-none bg-transparent cursor-pointer ${active ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
                    >
                      {active && (
                        <motion.div
                          layoutId="profActiveIndicator"
                          className="absolute inset-0 rounded-xl -z-10 shadow-lg"
                          style={{
                            background: `rgba(${themeAccentRgb}, 0.18)`,
                            border: `1px solid ${themeAccent}`,
                            boxShadow: `0 4px 15px rgba(${themeAccentRgb}, 0.25)`
                          }}
                          transition={{ type: 'spring', damping: 22, stiffness: 240 }}
                        />
                      )}
                      <div className="w-6 h-6 rounded-full overflow-hidden flex-shrink-0 bg-zinc-900 border border-zinc-800 flex items-center justify-center">
                        {p.photoUrl ? <img src={p.photoUrl} alt={p.name} className="w-full h-full object-cover" /> : <User size={11} className="text-zinc-600" />}
                      </div>
                      {p.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Painel: perfil do profissional selecionado, ou da barbearia por padrão */}
          <AnimatePresence mode="wait">
            {selectedProfessional ? (
              <motion.div key={selectedProfessional.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-3xl border border-zinc-900 bg-zinc-950/60 overflow-hidden shadow-2xl relative" style={cssVars}>
                <div className="flex items-start gap-4 p-5">
                  <div className="w-[72px] h-[72px] rounded-2xl overflow-hidden border-2 shadow-xl flex-shrink-0" style={{ borderColor: themeAccent, boxShadow: `0 0 20px rgba(${themeAccentRgb}, 0.25)` }}>
                    {selectedProfessional.photoUrl ? (
                      <img src={selectedProfessional.photoUrl} alt={selectedProfessional.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-zinc-900 flex items-center justify-center"><User size={28} className="text-zinc-600" /></div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0 pt-1">
                    <h4 className="font-black text-white text-base font-display" style={{ fontFamily: 'var(--font-display), Outfit, sans-serif' }}>{selectedProfessional.name}</h4>
                    <p className="text-[10px] text-zinc-500 uppercase font-black tracking-widest mt-0.5">Profissional de {b.shopName}</p>
                  </div>
                </div>

                {professionalPhotos && professionalPhotos.length > 0 ? (
                  <div className="px-5 pb-5">
                    <div className="flex items-center gap-1.5 mb-3">
                      <ImageIcon size={11} style={{ color: themeAccent }} />
                      <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500">Trabalhos de {selectedProfessional.name.split(' ')[0]}</span>
                      <span className="text-[10px] text-zinc-700 font-bold">({professionalPhotos.length})</span>
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {professionalPhotos.slice(0, 8).map(photo => (
                        <motion.div
                          key={photo.id}
                          whileHover={{ scale: 1.06 }}
                          whileTap={{ scale: 0.95 }}
                          onClick={() => setLightboxUrl(photo.url)}
                          className="aspect-square rounded-xl overflow-hidden border border-zinc-850 bg-zinc-900 cursor-pointer shadow-md"
                        >
                          <img src={photo.url} alt={photo.description || ''} className="w-full h-full object-cover" />
                        </motion.div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="px-5 pb-5">
                    <p className="text-[10px] text-zinc-600 italic">Ainda sem fotos de trabalhos desse profissional.</p>
                  </div>
                )}

                {selectedService && (
                  <div className="px-5 pb-4">
                    <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-white/[0.02] border border-white/[0.05]">
                      <Scissors size={12} style={{ color: themeAccent }} />
                      <span className="text-[10px] text-zinc-500 uppercase font-black tracking-wider">Serviço:</span>
                      <span className="text-[11px] font-black text-white uppercase tracking-wider">{selectedService.name}</span>
                      <span className="ml-auto text-[11px] font-black tracking-wider" style={{ color: themeAccent }}>R$ {Number(selectedService.price).toFixed(2)}</span>
                    </div>
                  </div>
                )}
              </motion.div>
            ) : (
              <motion.div key="shop" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-3xl border border-zinc-900 bg-zinc-950/60 overflow-hidden shadow-2xl relative" style={cssVars}>
                {/* Banner / Cover */}
                {b.bannerUrl && (
                  <div className="h-28 overflow-hidden relative">
                    <img src={b.bannerUrl} alt="" className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[#0a0a0a]" />
                  </div>
                )}

                <div className={`flex items-start gap-4 p-5 ${b.bannerUrl ? '-mt-8 relative z-10' : ''}`}>
                  <div className="relative flex-shrink-0">
                    <div className="w-[72px] h-[72px] rounded-2xl overflow-hidden border-2 shadow-xl" style={{ borderColor: themeAccent, boxShadow: `0 0 20px rgba(${themeAccentRgb}, 0.25)` }}>
                      {b.profilePhotoUrl ? (
                        <img src={b.profilePhotoUrl} alt={b.barberName} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full bg-zinc-900 flex items-center justify-center"><User size={28} className="text-zinc-600" /></div>
                      )}
                    </div>
                  </div>
                  <div className="flex-1 min-w-0 pt-1">
                    <h4 className="font-black text-white text-base font-display" style={{ fontFamily: 'var(--font-display), Outfit, sans-serif' }}>{b.barberName}</h4>
                    {b.specialties && <p className="text-[10px] text-zinc-500 uppercase font-black tracking-wider mt-0.5">{b.specialties}</p>}
                    <div className="flex items-center gap-3 mt-2">
                      {b.averageRating > 0 && (
                        <div className="flex items-center gap-1 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                          <Star size={10} className="text-amber-400 fill-amber-400" />
                          <span className="text-[11px] font-black text-amber-400">{b.averageRating.toFixed(1)}</span>
                          <span className="text-[9px] text-amber-400/50">({b.totalReviews})</span>
                        </div>
                      )}
                      {(b.city || b.neighborhood) && (
                        <div className="flex items-center gap-1 text-zinc-500">
                          <MapPin size={10} />
                          <span className="text-[10px] font-semibold">{b.neighborhood || b.city}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {b.description && (
                  <div className="px-5 pb-4">
                    <p className="text-[11px] text-zinc-450 leading-relaxed font-sans">{b.description}</p>
                  </div>
                )}

                {portfolioPhotos.length > 0 && (
                  <div className="px-5 pb-5">
                    <div className="flex items-center gap-1.5 mb-3">
                      <ImageIcon size={11} style={{ color: themeAccent }} />
                      <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500">Trabalhos</span>
                      <span className="text-[10px] text-zinc-700 font-bold">({portfolioPhotos.length})</span>
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {portfolioPhotos.slice(0, 8).map((photo, i) => (
                        <motion.div
                          key={i}
                          whileHover={{ scale: 1.06 }}
                          whileTap={{ scale: 0.95 }}
                          onClick={() => setLightboxUrl(photo.url)}
                          className="aspect-square rounded-xl overflow-hidden border border-zinc-850 bg-zinc-900 cursor-pointer shadow-md"
                        >
                          <img src={photo.url} alt={photo.caption || ''} className="w-full h-full object-cover" />
                        </motion.div>
                      ))}
                    </div>
                  </div>
                )}

                {selectedService && (
                  <div className="px-5 pb-4">
                    <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-white/[0.02] border border-white/[0.05]">
                      <Scissors size={12} style={{ color: themeAccent }} />
                      <span className="text-[10px] text-zinc-500 uppercase font-black tracking-wider">Serviço:</span>
                      <span className="text-[11px] font-black text-white uppercase tracking-wider">{selectedService.name}</span>
                      <span className="ml-auto text-[11px] font-black tracking-wider" style={{ color: themeAccent }}>R$ {Number(selectedService.price).toFixed(2)}</span>
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <div className="p-4 border-t border-zinc-900/80 bg-black/20">
          <GlassButton 
            disabled={!selectedBarberId} 
            onClick={() => setStep('datetime')} 
            size="default" 
            className="w-full btn-magnetic" 
            style={btnStyle(!!selectedBarberId)} 
            contentClassName="flex items-center justify-center font-black uppercase tracking-widest w-full text-xs py-3.5"
          >
            Escolher Horário
          </GlassButton>
        </div>
      </motion.div>
    );
  };

  // ─── STEP 3: DATE/TIME ───
  const renderSlotGrid = (label: string, emoji: string, slotList: DisplayTimeSlot[]) => {
    if (!slotList.length) return null;
    return (
      <div>
        <div className="flex items-center gap-2 mb-3">
          <span className="text-[10px] font-black uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">{emoji} {label}</span>
          <span className="text-[9px] font-black text-zinc-600 bg-white/[0.03] px-2 py-0.5 rounded-full border border-white/[0.05]">{slotList.length}</span>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {slotList.map((s) => {
            const active = selectedTime === s.time;
            return (
              <motion.button
                key={s.time}
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setSelectedTime(s.time)}
                className={`relative py-3 rounded-2xl text-center text-xs font-black tracking-wider transition-all cursor-pointer border-none z-10 ${active ? 'text-black font-black' : 'bg-zinc-950/60 border border-zinc-900 text-zinc-300 hover:border-zinc-800 hover:text-white'}`}
                style={{
                  background: active ? `linear-gradient(135deg, ${themeAccent}, ${themeAccent}dd)` : undefined,
                  boxShadow: active ? `0 4px 18px rgba(${themeAccentRgb}, 0.35)` : undefined,
                }}
              >
                {formatSlotTime(s.time)}
              </motion.button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderDateTime = () => (
    <motion.div key="datetime" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto px-5 pb-5" style={{ scrollbarWidth: 'none' }}>
        <div className="text-center mb-5">
          <span className="text-[8px] font-black uppercase tracking-[0.3em]" style={{ color: themeAccent }}>Selecione o Momento</span>
          <h3 className="text-lg font-black text-white uppercase tracking-wider mt-0.5 font-display" style={{ fontFamily: 'var(--font-display), Outfit, sans-serif' }}>
            Escolha o Horário
          </h3>
          <p className="text-[11px] text-zinc-450 mt-1 font-sans">
            {selectedService?.name} — <span className="font-black" style={{ color: themeAccent }}>R$ {Number(selectedService?.price || 0).toFixed(2)}</span>
          </p>
        </div>

        {/* Date strip */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500">Data do Atendimento</span>
            <span className="text-[9px] font-black uppercase tracking-widest px-3 py-1 rounded-full bg-white/[0.03] border border-white/[0.06]" style={{ color: themeAccent }}>
              {format(selectedDate, "MMM yyyy", { locale: ptBR })}
            </span>
          </div>
          <div className="flex overflow-x-auto gap-2 pb-2 scrollbar-none" style={{ scrollbarWidth: 'none' }}>
            {dates.map((d, i) => {
              const sel = d.getTime() === selectedDate.getTime();
              const isToday = i === 0;
              return (
                <button
                  key={i}
                  onClick={() => { setSelectedDate(d); setSelectedTime(null); }}
                  className={`relative flex-shrink-0 w-[4.2rem] py-3 flex flex-col items-center rounded-2xl transition-all border-none bg-transparent cursor-pointer z-10 ${sel ? 'text-white' : 'text-zinc-550 hover:text-zinc-350'}`}
                >
                  {sel && (
                    <motion.div
                      layoutId="activeDateIndicator"
                      className="absolute inset-0 rounded-2xl -z-10 shadow-lg"
                      style={{
                        background: `rgba(${themeAccentRgb}, 0.18)`,
                        border: `1px solid ${themeAccent}`,
                        boxShadow: `0 4px 15px rgba(${themeAccentRgb}, 0.25)`
                      }}
                      transition={{ type: 'spring', damping: 22, stiffness: 240 }}
                    />
                  )}
                  <span className="text-[9px] uppercase font-black tracking-widest mb-0.5" style={{ color: sel ? themeAccent : '#666' }}>
                    {isToday ? 'Hoje' : format(d, 'EEE', { locale: ptBR })}
                  </span>
                  <span className="text-lg font-black font-display" style={{ fontFamily: 'var(--font-display), Outfit, sans-serif', color: sel ? themeAccent : '#aaa' }}>
                    {format(d, 'dd')}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Time slots */}
        {loadingSlots ? (
          <div className="flex items-center justify-center py-16"><Loader2 className="animate-spin" size={24} style={{ color: themeAccent }} /></div>
        ) : slotsError ? (
          <ErrorState message="Não foi possível carregar os horários." onRetry={refetchSlots} />
        ) : availableSlots.length === 0 ? (
          <div className="text-center py-16 flex flex-col items-center">
            <AlertCircle size={28} className="text-zinc-800 mb-3" />
            <p className="text-xs font-black uppercase tracking-wider text-zinc-500">Sem horários disponíveis</p>
            <p className="text-[10px] text-zinc-650 mt-1 font-sans">Tente outra data no calendário</p>
          </div>
        ) : (
          <div className="space-y-6">
            {renderSlotGrid('Manhã', '🌅', morningSlots)}
            {renderSlotGrid('Tarde', '☀️', afternoonSlots)}
            {renderSlotGrid('Noite', '🌙', eveningSlots)}
          </div>
        )}
      </div>
      <div className="p-4 border-t border-zinc-900/80 bg-black/20">
        <GlassButton
          disabled={!selectedTime}
          onClick={() => {
            if (!user) {
              setShowAuthPopup(true);
              return;
            }
            setStep('confirm');
          }}
          size="default" className="w-full btn-magnetic" style={btnStyle(!!selectedTime)}
          contentClassName="flex items-center justify-center font-black uppercase tracking-widest w-full text-xs py-3.5"
        >
          {!user ? 'Faça Login para Continuar' : 'Revisar Agendamento'}
        </GlassButton>
      </div>
    </motion.div>
  );

  // ─── STEP 4: CONFIRM ───
  const renderConfirm = () => (
    <motion.div key="confirm" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto px-5 pb-5" style={{ scrollbarWidth: 'none' }}>
        <div className="text-center mb-5">
          <span className="text-[8px] font-black uppercase tracking-[0.3em]" style={{ color: themeAccent }}>Resumo VIP</span>
          <h3 className="text-lg font-black text-white uppercase tracking-wider mt-0.5 font-display" style={{ fontFamily: 'var(--font-display), Outfit, sans-serif' }}>
            Confirme seu Agendamento
          </h3>
        </div>

        {/* ═══ TICKET STUB LUXURY CARD ═══ */}
        <div className="relative rounded-3xl p-5 border overflow-hidden backdrop-blur-xl shadow-2xl"
          style={{
            background: 'linear-gradient(168deg, rgba(20, 20, 22, 0.9) 0%, rgba(10, 10, 12, 0.95) 100%)',
            borderColor: `rgba(${themeAccentRgb}, 0.25)`,
            boxShadow: `0 20px 40px -10px rgba(0,0,0,0.8), 0 0 30px rgba(${themeAccentRgb}, 0.1)`
          }}>
          {/* Semi-circular Ticket Notches */}
          <div className="absolute top-1/2 -left-3.5 w-7 h-7 rounded-full bg-[#0a0a0a] border border-zinc-800 -translate-y-1/2 z-20" />
          <div className="absolute top-1/2 -right-3.5 w-7 h-7 rounded-full bg-[#0a0a0a] border border-zinc-800 -translate-y-1/2 z-20" />

          {/* Top Ticket Header: Barber Info */}
          <div className="flex items-center gap-3.5 pb-4 border-b border-dashed border-zinc-800/80">
            <div className="w-12 h-12 rounded-2xl overflow-hidden border-2 flex-shrink-0 shadow-lg" style={{ borderColor: themeAccent }}>
              {barberInfo.profilePhotoUrl || barberInfo.logoUrl ? (
                <img src={barberInfo.profilePhotoUrl || barberInfo.logoUrl} alt="" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full bg-zinc-900 flex items-center justify-center"><User size={18} className="text-zinc-600" /></div>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <span className="text-[8px] font-black uppercase tracking-widest text-zinc-550 block">{barberInfo.shopName}</span>
              <h4 className="font-black text-white text-sm truncate uppercase tracking-wider font-display" style={{ fontFamily: 'var(--font-display), Outfit, sans-serif' }}>
                {barberInfo.barberName}
              </h4>
            </div>
          </div>

          {/* Middle Ticket Section: Main Service & Time Display */}
          <div className="py-4 border-b border-dashed border-zinc-800/80 space-y-3 font-sans">
            <div className="flex justify-between items-center">
              <div>
                <span className="text-[8px] font-black uppercase tracking-widest text-zinc-550 block">Serviço Principal</span>
                <p className="text-xs font-black text-white uppercase tracking-wider mt-0.5">{selectedService?.name}</p>
                <p className="text-[10px] text-zinc-500">Duração: {selectedService?.durationMinutes} min</p>
              </div>
              <span className="text-sm font-black tracking-wider" style={{ color: themeAccent }}>
                R$ {Number(selectedService?.price || 0).toFixed(2)}
              </span>
            </div>

            {selectedProfessional && (
              <div className="flex justify-between items-center pt-2 border-t border-zinc-900/60">
                <span className="text-[9px] font-black uppercase tracking-widest text-zinc-500">Profissional Escolhido</span>
                <span className="text-[10px] font-black text-zinc-300 uppercase tracking-wider">{selectedProfessional.name}</span>
              </div>
            )}

            <div className="flex justify-between items-center pt-2 border-t border-zinc-900/60">
              <span className="text-[9px] font-black uppercase tracking-widest text-zinc-500">Data & Horário</span>
              <div className="text-right">
                <p className="text-xs font-black uppercase tracking-widest text-white">
                  {selectedTime && format(new Date(selectedTime), "dd 'de' MMM", { locale: ptBR })}
                </p>
                <p className="text-xs font-black uppercase tracking-widest" style={{ color: themeAccent }}>
                  {selectedTime && format(new Date(selectedTime), 'HH:mm')} hrs
                </p>
              </div>
            </div>
          </div>

          {/* Bottom Barcode Graphic */}
          <div className="pt-3.5 flex items-center justify-between opacity-40">
            <div className="flex items-center gap-1">
              {Array.from({ length: 18 }).map((_, i) => (
                <div key={i} className="bg-zinc-400" style={{ width: i % 3 === 0 ? '3px' : '1px', height: '16px' }} />
              ))}
            </div>
            <span className="text-[8px] font-black tracking-widest text-zinc-500">FLOW-VIP-PASS</span>
          </div>
        </div>

        {/* UPSELL SECTION */}
        {upsellsError && (
          <div className="mt-5 flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-rose-500/[0.06] border border-rose-500/20">
            <span className="text-[10px] text-rose-400 font-sans">Não foi possível carregar as ofertas.</span>
            <button onClick={() => refetchUpsells()} className="text-[9px] font-black uppercase tracking-widest text-rose-300 hover:text-white transition-colors flex-shrink-0 cursor-pointer">
              Tentar novamente
            </button>
          </div>
        )}
        {displayUpsells.length > 0 && (
          <div className="mt-6">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-sm">🔥</span>
              <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Aproveite — Ofertas & Combos com Desconto</span>
            </div>
            <div className="space-y-2.5">
              {displayUpsells.map((u: UpsellItem) => {
                const isAdded = selectedUpsells.has(u.id);
                return (
                  <motion.div
                    key={u.id}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => toggleUpsell(u.id)}
                    className={`rounded-2xl p-3 border transition-all cursor-pointer flex items-center gap-3 ${isAdded ? 'bg-zinc-900/90 border-[#c9a35a]' : 'bg-zinc-950/40 border-zinc-900 hover:border-zinc-800'}`}
                  >
                    <div className="w-12 h-12 rounded-xl overflow-hidden flex-shrink-0 border border-zinc-850 bg-zinc-900">
                      {u.imageUrl ? (
                        <img src={u.imageUrl} alt={u.name} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          {u.itemType === 'Service' ? <Scissors size={14} className="text-zinc-600" /> : <span className="text-zinc-600 text-sm">📦</span>}
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0 font-sans">
                      <div className="flex items-center gap-2">
                        <h5 className="font-black text-white text-xs truncate uppercase tracking-wider">{u.name}</h5>
                        <span className="text-[8px] font-black px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400">
                          -{u.discountPercent.toFixed(0)}% OFF
                        </span>
                      </div>
                      {u.description && <p className="text-[10px] text-zinc-550 truncate mt-0.5">{u.description}</p>}
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[10px] text-zinc-600 line-through">R$ {u.originalPrice.toFixed(2)}</span>
                        <span className="text-[11px] font-black" style={{ color: themeAccent }}>R$ {u.finalPrice.toFixed(2)}</span>
                      </div>
                    </div>
                    <div className={`w-6 h-6 rounded-lg border flex items-center justify-center flex-shrink-0 transition-all ${isAdded ? 'bg-[#c9a35a]/20 border-[#c9a35a]' : 'border-zinc-800 bg-zinc-900'}`}>
                      {isAdded && <CheckCircle size={14} style={{ color: themeAccent }} />}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        )}

        {/* PROGRAMA DE FIDELIDADE — usa um corte da assinatura ativa, mutuamente exclusivo com cupom */}
        {applicableLoyaltySubscription && (
          <div className="mt-6">
            <div className="flex items-center gap-2 mb-3">
              <Repeat size={13} style={{ color: themeAccent }} />
              <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Usar Plano de Fidelidade</span>
            </div>
            <motion.div
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => {
                const isAdded = selectedLoyaltySubscriptionId === applicableLoyaltySubscription.id;
                setSelectedLoyaltySubscriptionId(isAdded ? null : applicableLoyaltySubscription.id);
                if (!isAdded) setSelectedUserCouponId(null);
              }}
              className={`rounded-2xl p-3 border transition-all cursor-pointer flex items-center gap-3 ${selectedLoyaltySubscriptionId === applicableLoyaltySubscription.id ? 'bg-zinc-900/90 border-[#c9a35a]' : 'bg-zinc-950/40 border-zinc-900 hover:border-zinc-800'}`}
            >
              <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 bg-[#c9a35a]/10 border border-[#c9a35a]/20">
                <Repeat size={14} style={{ color: themeAccent }} />
              </div>
              <div className="flex-1 min-w-0 font-sans">
                <h5 className="font-black text-white text-xs truncate uppercase tracking-wider">{applicableLoyaltySubscription.loyaltyPlanName}</h5>
                <p className="text-[9px] text-zinc-550 mt-0.5">
                  {applicableLoyaltySubscription.cutsPerMonth == null
                    ? 'Cortes ilimitados neste mês'
                    : `${applicableLoyaltySubscription.cutsRemainingThisPeriod ?? 0} de ${applicableLoyaltySubscription.cutsPerMonth} cortes restantes`}
                </p>
              </div>
              <div className={`w-6 h-6 rounded-lg border flex items-center justify-center flex-shrink-0 transition-all ${selectedLoyaltySubscriptionId === applicableLoyaltySubscription.id ? 'bg-[#c9a35a]/20 border-[#c9a35a]' : 'border-zinc-800 bg-zinc-900'}`}>
                {selectedLoyaltySubscriptionId === applicableLoyaltySubscription.id && <CheckCircle size={14} style={{ color: themeAccent }} />}
              </div>
            </motion.div>
          </div>
        )}

        {/* CUPONS SECTION */}
        {applicableCoupons.length > 0 && !selectedLoyaltySubscriptionId && (
          <div className="mt-6">
            <div className="flex items-center gap-2 mb-3">
              <Ticket size={13} style={{ color: themeAccent }} />
              <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Aplicar Cupom VIP</span>
            </div>
            <div className="space-y-2">
              {applicableCoupons.map((uc: UserCouponItem) => {
                const isAdded = selectedUserCouponId === uc.id;
                return (
                  <motion.div
                    key={uc.id}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                      setSelectedUserCouponId(isAdded ? null : uc.id);
                      if (!isAdded) setSelectedLoyaltySubscriptionId(null);
                    }}
                    className={`rounded-2xl p-3 border transition-all cursor-pointer flex items-center gap-3 ${isAdded ? 'bg-zinc-900/90 border-[#c9a35a]' : 'bg-zinc-950/40 border-zinc-900 hover:border-zinc-800'}`}
                  >
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 bg-[#c9a35a]/10 border border-[#c9a35a]/20">
                      <Ticket size={14} style={{ color: themeAccent }} />
                    </div>
                    <div className="flex-1 min-w-0 font-sans">
                      <div className="flex items-center gap-2">
                        <h5 className="font-black text-white text-xs truncate uppercase tracking-wider">{uc.coupon.title}</h5>
                        <span className="text-[8px] font-black px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400">
                          {formatDiscount(uc.coupon)}
                        </span>
                      </div>
                      <p className="text-[9px] text-zinc-550 truncate mt-0.5">{uc.uniqueCode}</p>
                    </div>
                    <div className={`w-6 h-6 rounded-lg border flex items-center justify-center flex-shrink-0 transition-all ${isAdded ? 'bg-[#c9a35a]/20 border-[#c9a35a]' : 'border-zinc-800 bg-zinc-900'}`}>
                      {isAdded && <CheckCircle size={14} style={{ color: themeAccent }} />}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        )}

        {/* OBSERVAÇÕES */}
        <div className="mt-5">
          <label className="text-[9px] text-zinc-500 uppercase tracking-widest font-black mb-1.5 block">Observações (opcional)</label>
          <textarea
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Ex: Quero o degradê mais baixo..."
            className="w-full bg-zinc-950/80 border border-zinc-900 focus:border-[#c9a35a] rounded-2xl px-4 py-3 text-xs text-white placeholder:text-zinc-700 outline-none transition-colors resize-none h-16 font-sans"
          />
        </div>
      </div>

      {/* TOTAL BAR & CONFIRM ACTION */}
      <div className="p-4 border-t border-zinc-900/80 bg-black/40 space-y-3 relative overflow-hidden font-sans">
        {/* Glow halo light under CTA button */}
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-64 h-20 rounded-full pointer-events-none filter blur-[35px]"
          style={{ background: `radial-gradient(circle, rgba(${themeAccentRgb}, 0.25) 0%, transparent 70%)` }} />

        <div className="flex justify-between items-center px-1 font-sans relative z-10">
          <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">
            {selectedLoyaltySubscriptionId ? 'Corte Incluso na Assinatura' : 'Total a Pagar'}
          </span>
          <span className="text-xl font-black font-sans tracking-wider" style={{ color: themeAccent }}>
            R$ {finalTotal.toFixed(2)}
          </span>
        </div>

        {confirmError && (
          <div className="relative z-10 flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-950/40 px-3 py-2.5 text-[11px] leading-snug text-red-300 font-sans">
            <AlertCircle size={14} className="mt-0.5 shrink-0" />
            <span>{confirmError}</span>
          </div>
        )}

        <motion.button
          whileHover={{ scale: 1.025, boxShadow: `0 15px 35px rgba(${themeAccentRgb}, 0.5)` }}
          whileTap={{ scale: 0.975 }}
          disabled={createMutation.isPending}
          onClick={handleConfirm}
          className="w-full py-4 rounded-2xl text-xs font-black uppercase tracking-widest text-black flex items-center justify-center gap-2 cursor-pointer transition-all shadow-2xl relative z-10 font-sans border-none"
          style={{
            background: `linear-gradient(135deg, ${themeAccent}, ${themeAccent}ee)`,
            boxShadow: `0 10px 30px -5px rgba(${themeAccentRgb}, 0.45)`,
          }}
        >
          {createMutation.isPending ? (
            <><Loader2 size={16} className="animate-spin" /> Processando Agendamento...</>
          ) : (
            <><CheckCircle size={16} className="text-black" /> Confirmar Agendamento VIP</>
          )}
        </motion.button>
      </div>
    </motion.div>
  );

  // ─── STEP 5: SUCCESS ───
  const renderSuccess = () => (
    <motion.div key="success" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col h-full items-center justify-start overflow-y-auto p-8 text-center relative">
      {/* Glow de fundo premium */}
      <div className="absolute top-0 right-0 w-44 h-44 rounded-full pointer-events-none filter blur-[60px] opacity-40"
        style={{ background: `radial-gradient(circle, ${themeAccent} 0%, transparent 70%)` }} />
      <div className="absolute bottom-0 left-0 w-32 h-32 rounded-full pointer-events-none filter blur-[50px] opacity-20"
        style={{ background: 'radial-gradient(circle, rgba(249,115,22,0.1) 0%, transparent 70%)' }} />

      <motion.div initial={{ scale: 0, rotate: -180 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', delay: 0.1, damping: 12 }} className="relative z-10">
        <div className="w-24 h-24 rounded-full flex items-center justify-center mb-6" style={{ background: `rgba(${themeAccentRgb}, 0.08)`, border: `2.5px solid ${themeAccent}`, boxShadow: `0 0 40px rgba(${themeAccentRgb}, 0.25)` }}>
          <CheckCircle size={40} style={{ color: themeAccent }} />
        </div>
      </motion.div>
      <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="relative z-10 w-full flex flex-col items-center">
        <h3 className="text-2xl font-black text-white mb-4 uppercase tracking-wider font-display">Agendado!</h3>
        <div className="glass-confirm-card inline-block px-7 py-4 w-full max-w-[320px] rounded-3xl border border-white/[0.05]" style={{ ...cssVars, background: 'rgba(255,255,255,0.02)' }}>
          <p className="text-white text-sm font-black uppercase tracking-wider">{selectedService?.name}</p>
          <p className="text-zinc-500 text-xs mt-1">com {selectedProfessional?.name || barberInfo.barberName}</p>
          <p className="text-base font-black mt-3 uppercase tracking-widest" style={{ color: themeAccent }}>
            {selectedTime && format(new Date(selectedTime), "dd/MM 'às' HH:mm")}
          </p>
          {selectedUpsells.size > 0 && (
            <p className="text-[10px] text-zinc-550 mt-3 pt-3 border-t border-white/[0.06]">
              + {selectedUpsells.size} {selectedUpsells.size === 1 ? 'item extra' : 'itens extras'} · Total R$ {finalTotal.toFixed(2)}
            </p>
          )}
        </div>
      </motion.div>
      <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="mt-5 max-w-xs text-center text-xs leading-relaxed text-zinc-500 relative z-10">
        Seu horário foi reservado. Você pode acompanhar ou alterar o agendamento na sua área.
      </motion.p>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="mt-6 flex flex-col items-center gap-3.5 w-full max-w-xs relative z-10">
        <GlassButton
          onClick={() => {
            onClose();
            if (onViewAppointments) {
              onViewAppointments();
            } else {
              navigate('/appointments');
            }
          }}
          className="btn-magnetic w-full"
          style={{ background: grad, color: '#000', border: 'none' } as React.CSSProperties}
          contentClassName="font-black uppercase tracking-widest text-[11px] py-3.5 flex items-center justify-center gap-1.5 w-full"
        >
          <CalendarIcon size={13} /> Ver Meus Agendamentos
        </GlassButton>
        <button onClick={onClose} className="text-[10px] font-black uppercase tracking-widest text-zinc-500 hover:text-zinc-300 transition-colors px-4 py-2 bg-transparent border-none">
          Fechar
        </button>
      </motion.div>
    </motion.div>
  );

  // ─── LIGHTBOX ───
  const renderLightbox = () => {
    if (!lightboxUrl) return null;
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/95 backdrop-blur-sm z-50 flex items-center justify-center p-6"
        onClick={() => setLightboxUrl(null)}
      >
        <motion.button initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/[0.06] border border-white/[0.1] flex items-center justify-center text-zinc-400 hover:text-white transition-colors" onClick={() => setLightboxUrl(null)}>
          <X size={16} />
        </motion.button>
        <motion.img initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} src={lightboxUrl} alt="" className="max-w-full max-h-full rounded-2xl object-contain shadow-2xl" />
      </motion.div>
    );
  };

  const modalContent = (
    <AnimatePresence>
      {isOpen && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 glass-modal-backdrop z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 220 }}
            className="w-full sm:max-w-lg h-[92vh] sm:h-[85vh] glass-modal sm:rounded-[28px] rounded-t-[28px] flex flex-col relative overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 pt-4 pb-1 z-10">
              <div className="flex items-center gap-3">
                {step !== 'service' && step !== 'success' && (
                  <motion.button whileTap={{ scale: 0.9 }} onClick={handleBack} className="w-8 h-8 flex items-center justify-center rounded-full bg-white/[0.04] text-zinc-400 hover:text-white border border-white/[0.06] transition-colors">
                    <ChevronLeft size={16} />
                  </motion.button>
                )}
                <h2 className="text-sm font-bold text-white">{stepLabels[step]}</h2>
              </div>
              <motion.button whileTap={{ scale: 0.9 }} onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full bg-white/[0.04] text-zinc-400 hover:text-white border border-white/[0.06] transition-colors">
                <X size={14} />
              </motion.button>
            </div>

            {step !== 'success' && <StepDots step={step} themeAccent={themeAccent} />}

            <div className="flex-1 overflow-hidden relative">
              <AnimatePresence mode="wait">
                {step === 'service' && renderService()}
                {step === 'barber' && renderBarber()}
                {step === 'datetime' && renderDateTime()}
                {step === 'confirm' && renderConfirm()}
                {step === 'success' && renderSuccess()}
              </AnimatePresence>
              <AnimatePresence>{renderLightbox()}</AnimatePresence>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <>
      {modalContent}
      <AuthPopup isOpen={showAuthPopup} onClose={() => setShowAuthPopup(false)} onSuccess={() => setShowAuthPopup(false)} />
    </>
  );
}