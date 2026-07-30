import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Clock,
  User,
  Phone,
  ShoppingCart,
  ArrowLeft,
  CheckCircle2,
  Plus,
  Search,
  Package,
  Trash2,
  Image as ImageIcon,
  Wallpaper,
  X,
  Loader2,
} from 'lucide-react';
import { professionalsApi, appointmentsApi, barbersApi } from '../../api/services';
import { api } from '../../api/client';
import toast from 'react-hot-toast';

interface ServiceItem {
  id: string;
  name: string;
  price: number;
  durationMinutes: number;
}

interface StoreProduct {
  id: string;
  name: string;
  price: number;
  stock: number;
  imageUrl?: string;
}

const backgroundOptions = ['/bg/street.png', '/bg/classic.png', '/bg/modern.png', ''];

// === Hook de Tela de Descanso (Idle Mode) ===
const useIdleTimer = (timeoutMs = 25000) => {
  const [isIdle, setIsIdle] = useState(false);

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout>;

    const resetIdle = () => {
      setIsIdle(false);
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => setIsIdle(true), timeoutMs);
    };

    window.addEventListener('mousemove', resetIdle);
    window.addEventListener('mousedown', resetIdle);
    window.addEventListener('touchstart', resetIdle);
    window.addEventListener('keydown', resetIdle);
    window.addEventListener('scroll', resetIdle);

    resetIdle();

    return () => {
      window.removeEventListener('mousemove', resetIdle);
      window.removeEventListener('mousedown', resetIdle);
      window.removeEventListener('touchstart', resetIdle);
      window.removeEventListener('keydown', resetIdle);
      window.removeEventListener('scroll', resetIdle);
      clearTimeout(timeoutId);
    };
  }, [timeoutMs]);

  return isIdle;
};

// Hook de Sequenciador do Modo Descanso
const useIdleSequence = (isIdle: boolean) => {
  const [phase, setPhase] = useState<'timer' | 'products' | 'photos'>('timer');

  useEffect(() => {
    if (!isIdle) {
      const resetTimeout = setTimeout(() => setPhase('timer'), 0);
      return () => clearTimeout(resetTimeout);
    }

    let timeout: ReturnType<typeof setTimeout>;

    const runSequence = (currentPhase: 'timer' | 'products' | 'photos') => {
      setPhase(currentPhase);

      if (currentPhase === 'timer') {
        timeout = setTimeout(() => runSequence('products'), 5000);
      } else if (currentPhase === 'products') {
        timeout = setTimeout(() => runSequence('photos'), 15000);
      } else if (currentPhase === 'photos') {
        timeout = setTimeout(() => runSequence('timer'), 15000);
      }
    };

    timeout = setTimeout(() => runSequence('timer'), 0);

    return () => clearTimeout(timeout);
  }, [isIdle]);

  return phase;
};

// === Componente Marquee (Letreiro/Esteira Infinita) ===
const InfiniteMarquee = ({ children, speed = 20, reverse = false, vertical = false, className = '' }: { children: React.ReactNode; speed?: number; reverse?: boolean; vertical?: boolean; className?: string }) => {
  if (vertical) {
    return (
      <div className={`overflow-hidden flex flex-col h-full w-full mask-image-vertical ${className}`}>
        <motion.div
          className="flex flex-col shrink-0 items-center gap-6 pb-6"
          animate={{ y: reverse ? ['-50%', '0%'] : ['0%', '-50%'] }}
          transition={{ ease: 'linear' as const, duration: speed, repeat: Infinity }}
        >
          <div className="flex flex-col shrink-0 items-center gap-6">{children}</div>
          <div className="flex flex-col shrink-0 items-center gap-6">{children}</div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className={`overflow-hidden whitespace-nowrap flex w-full mask-image-horizontal ${className}`}>
      <motion.div
        className="flex shrink-0 items-center"
        animate={{ x: reverse ? ['-50%', '0%'] : ['0%', '-50%'] }}
        transition={{ ease: 'linear' as const, duration: speed, repeat: Infinity }}
      >
        <div className="flex shrink-0 items-center">{children}</div>
        <div className="flex shrink-0 items-center">{children}</div>
      </motion.div>
    </div>
  );
};

// === Componentes Base ===
const TiltGlassCard = ({ children, className = '', isIdle = false }: { children: React.ReactNode; className?: string; isIdle?: boolean }) => {
  const [rotateX, setRotateX] = useState(0);
  const [rotateY, setRotateY] = useState(0);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isIdle) return;
    const card = e.currentTarget;
    const rect = card.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const centerX = rect.width / 2;
    const centerY = rect.height / 2;

    const rotateXValue = ((y - centerY) / centerY) * -3;
    const rotateYValue = ((x - centerX) / centerX) * 3;

    setRotateX(rotateXValue);
    setRotateY(rotateYValue);
  };

  const handleMouseLeave = () => {
    setRotateX(0);
    setRotateY(0);
  };

  return (
    <motion.div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      animate={{ rotateX: isIdle ? 0 : rotateX, rotateY: isIdle ? 0 : rotateY }}
      transition={{ type: 'spring', stiffness: 300, damping: 30, mass: 0.5 }}
      style={{ perspective: 1000, transformStyle: 'preserve-3d' }}
      className="relative group"
    >
      <div
        className={`bg-[#111113]/80 border border-white/5 backdrop-blur-md rounded-[20px] p-5 md:p-6 transition-colors duration-1000 relative z-10 ${isIdle ? '' : 'animate-glow-pulse'} ${className}`}
        style={{ height: '100%', display: 'flex', flexDirection: 'column' }}
      >
        <div style={{ transform: 'translateZ(20px)', height: '100%', display: 'flex', flexDirection: 'column' }}>
          {children}
        </div>
      </div>
    </motion.div>
  );
};

const SectionLabel = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => (
  <h2 className={`font-semibold text-xs text-white/60 mb-4 flex items-center gap-2 ${className}`}>
    {children}
  </h2>
);

// === Partículas Flutuantes ===
const FloatingParticle = ({ x, y, text }: { x: number; y: number; text: string }) => (
  <motion.div
    initial={{ opacity: 1, y, x, scale: 0.5 }}
    animate={{ opacity: 0, y: y - 60, scale: 1.2 }}
    transition={{ duration: 0.8, ease: 'easeOut' as const }}
    className="fixed pointer-events-none z-[9999] font-black text-[#22c55e] text-sm drop-shadow-[0_0_10px_rgba(34,197,94,0.8)]"
    style={{ left: x, top: y }}
  >
    {text}
  </motion.div>
);

// === Thumb de produto com fallback pra imagem ausente/quebrada ===
const ProductThumb = ({ url, name, size = 24, iconClassName = 'text-[#3b82f6]', imgClassName = 'w-full h-full object-cover' }: { url?: string; name: string; size?: number; iconClassName?: string; imgClassName?: string }) => {
  const [broken, setBroken] = useState(false);
  if (!url || broken) {
    return <Package size={size} className={iconClassName} />;
  }
  return (
    <img
      src={url}
      alt={name}
      className={imgClassName}
      onError={() => setBroken(true)}
    />
  );
};

// === Hook do Cronômetro ===
const useTimer = (startedAt: Date | null) => {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!startedAt) return;
    const updateElapsed = () => setElapsed(Math.floor((Date.now() - startedAt.getTime()) / 1000));
    updateElapsed();
    const interval = setInterval(updateElapsed, 1000);
    return () => clearInterval(interval);
  }, [startedAt]);

  const h = Math.floor(elapsed / 3600);
  const m = Math.floor((elapsed % 3600) / 60);
  const s = elapsed % 60;

  return {
    formatted: `${h > 0 ? h.toString().padStart(2, '0') + ':' : ''}${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`,
  };
};

export function AtendimentoPage() {
  const { appointmentId } = useParams<{ appointmentId: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [searchQuery, setSearchQuery] = useState('');
  const [particles, setParticles] = useState<{ id: number; x: number; y: number; text: string }[]>([]);
  const particleId = useRef(0);
  const [currentBg, setCurrentBg] = useState(backgroundOptions[0]);
  const [showBgPicker, setShowBgPicker] = useState(false);
  const [showGallery, setShowGallery] = useState(false);
  const [actingItemId, setActingItemId] = useState<string | null>(null);

  const isIdle = useIdleTimer(25000);
  const idlePhase = useIdleSequence(isIdle);

  const { data: me } = useQuery({
    queryKey: ['professional-me'],
    queryFn: () => professionalsApi.getMe(),
  });

  const { data: agenda, isLoading: agendaLoading } = useQuery({
    queryKey: ['professional-agenda'],
    queryFn: () => appointmentsApi.getProfessionalAgenda(),
    enabled: !!me?.id,
    refetchInterval: 15000,
  });

  const appointment = agenda?.find(a => a.id === appointmentId) || null;

  const { data: storeProducts } = useQuery<StoreProduct[]>({
    queryKey: ['store-products', me?.barberProfileId],
    queryFn: () => api.get('/store/products', { params: { barberProfileId: me!.barberProfileId } }).then(r => r.data),
    enabled: !!me?.barberProfileId,
  });

  const { data: photos } = useQuery({
    queryKey: ['professional-photos', me?.id],
    queryFn: () => professionalsApi.getPhotos(me!.id),
    enabled: !!me?.id,
  });

  const { data: serviceCommissions } = useQuery({
    queryKey: ['professional-service-commissions', me?.id],
    queryFn: () => professionalsApi.getServiceCommissions(me!.id),
    enabled: !!me?.id,
  });

  const [quickServiceOpen, setQuickServiceOpen] = useState(false);

  const { data: services } = useQuery<ServiceItem[]>({
    queryKey: ['barber-services', me?.barberProfileId],
    queryFn: () => barbersApi.getServices(me!.barberProfileId),
    enabled: !!me?.barberProfileId && quickServiceOpen,
  });

  const startMutation = useMutation({
    mutationFn: (id: string) => appointmentsApi.professionalStart(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['professional-agenda'] }),
    onError: (err: any) => {
      // Sem isso a tela ficava travada mostrando cronômetro/finalizar pra um
      // atendimento que na verdade nunca começou no servidor (ex: profissional
      // já em outro atendimento) — o usuário via "Em Atendimento" e depois um
      // segundo erro travado ao tentar finalizar, sem entender por quê.
      toast.error(err?.response?.data?.message || 'Não foi possível iniciar esse atendimento.');
      navigate('/minha-area', { replace: true });
    },
  });

  // Se chegou aqui com o agendamento ainda só confirmado, inicia automaticamente.
  useEffect(() => {
    if (appointment && appointment.status === 'Confirmed' && !startMutation.isPending) {
      startMutation.mutate(appointment.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appointment?.id, appointment?.status]);

  const sellMutation = useMutation({
    mutationFn: (productId: string) => appointmentsApi.professionalSellProduct(appointmentId!, productId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['professional-agenda'] }),
    onError: () => toast.error('Erro ao vender produto.'),
  });

  const removeSaleMutation = useMutation({
    mutationFn: (itemId: string) => appointmentsApi.professionalRemoveSaleItem(appointmentId!, itemId),
    onMutate: (itemId) => setActingItemId(itemId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['professional-agenda'] }),
    onError: () => toast.error('Erro ao remover item.'),
    onSettled: () => setActingItemId(null),
  });

  const sellServiceMutation = useMutation({
    mutationFn: (serviceId: string) => appointmentsApi.professionalSellService(appointmentId!, serviceId),
    onSuccess: () => { toast.success('Serviço adicionado!'); qc.invalidateQueries({ queryKey: ['professional-agenda'] }); setQuickServiceOpen(false); },
    onError: () => toast.error('Erro ao adicionar serviço.'),
  });

  const [finalizeModalOpen, setFinalizeModalOpen] = useState(false);
  const [paymentReceivedBy, setPaymentReceivedBy] = useState<'Shop' | 'Professional' | 'App'>('Shop');

  const completeMutation = useMutation({
    mutationFn: () => appointmentsApi.professionalComplete(appointmentId!, paymentReceivedBy),
    onSuccess: () => {
      toast.success('Atendimento concluído!');
      qc.invalidateQueries({ queryKey: ['professional-agenda'] });
      qc.invalidateQueries({ queryKey: ['professional-stats', me?.id] });
      setFinalizeModalOpen(false);
      navigate('/minha-area');
    },
    onError: () => toast.error('Erro ao concluir atendimento.'),
  });

  const handleAddWithEffect = (e: React.MouseEvent<HTMLButtonElement>, product: StoreProduct) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const newParticle = {
      id: ++particleId.current,
      x: rect.left + rect.width / 2 - 20,
      y: rect.top - 10,
      text: `+R$${product.price.toFixed(0)}`,
    };

    setParticles(prev => [...prev, newParticle]);
    setTimeout(() => {
      setParticles(prev => prev.filter(p => p.id !== newParticle.id));
    }, 800);

    sellMutation.mutate(product.id);
  };

  const startedAt = appointment?.startedAt ? new Date(appointment.startedAt) : null;
  const timer = useTimer(startedAt);

  const pdvItems = appointment?.upsellItems?.filter(i => i.isPdvSale) || [];
  const cartItems = pdvItems.filter(i => i.itemType !== 'Service');
  const extraServiceItems = pdvItems.filter(i => i.itemType === 'Service');
  const productCommissionPercent = me?.productCommissionPercent || 0;
  const serviceCommissionPercent = me?.serviceCommissionPercent || 0;
  const productsTotal = cartItems.reduce((acc, item) => acc + item.finalPrice, 0);
  const extraServicesTotal = extraServiceItems.reduce((acc, item) => acc + item.finalPrice, 0);
  const productCommissionAmount = Math.round(productsTotal * (productCommissionPercent / 100) * 100) / 100;
  const totalCommission = productCommissionAmount;
  const grandTotal = (appointment?.servicePrice || 0) + extraServicesTotal + productsTotal;
  const galleryPhotos = photos || [];

  const effectivePercentFor = (serviceId?: string) =>
    serviceCommissions?.find(sc => sc.serviceId === serviceId)?.overridePercent ?? serviceCommissionPercent;

  const mainPercent = effectivePercentFor(appointment?.serviceId);
  const mainProfessionalAmount = Math.round((appointment?.servicePrice || 0) * (mainPercent / 100) * 100) / 100;
  const extraProfessionalAmount = extraServiceItems.reduce((acc, i) =>
    acc + Math.round(i.finalPrice * (effectivePercentFor(i.serviceId) / 100) * 100) / 100, 0);

  const serviceRevenue = (appointment?.servicePrice || 0) + extraServiceItems.reduce((acc, i) => acc + i.finalPrice, 0);
  const professionalServiceAmount = mainProfessionalAmount + extraProfessionalAmount;
  const effectiveCommissionPercent = serviceRevenue > 0 ? (professionalServiceAmount / serviceRevenue) * 100 : serviceCommissionPercent;
  const professionalTotalAmount = professionalServiceAmount + productCommissionAmount;
  const shopTotalAmount = grandTotal - professionalTotalAmount;

  const containerVariants = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.1 } },
  };

  const idleTransition = { duration: 1, ease: 'easeInOut' as const };

  if (agendaLoading || !me) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0a0a0a]">
        <Loader2 className="animate-spin text-white/40" size={28} />
      </div>
    );
  }

  if (!appointment) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-[#0a0a0a] text-center px-4">
        <p className="text-white/60 text-sm">Esse atendimento não foi encontrado na sua agenda de hoje.</p>
        <Link to="/minha-area" className="text-xs font-bold uppercase tracking-widest text-[#3b82f6]">Voltar pra minha área</Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen text-white font-sans selection:bg-[#3b82f6]/30 perspective-1000 relative overflow-x-hidden">

      {/* Estilos Globais para a Tela (Glow e Fontes) */}
      <style dangerouslySetInnerHTML={{ __html: `
        @import url('https://fonts.googleapis.com/css2?family=Great+Vibes&display=swap');

        .font-signature {
          font-family: 'Great Vibes', cursive;
        }

        .mask-image-horizontal {
          -webkit-mask-image: linear-gradient(to right, transparent, black 5%, black 95%, transparent);
          mask-image: linear-gradient(to right, transparent, black 5%, black 95%, transparent);
        }
        .mask-image-vertical {
          -webkit-mask-image: linear-gradient(to bottom, transparent, black 10%, black 90%, transparent);
          mask-image: linear-gradient(to bottom, transparent, black 10%, black 90%, transparent);
        }

        @keyframes glow-pulse {
          0% { box-shadow: 0 0 15px rgba(59,130,246,0.05), inset 0 0 10px rgba(59,130,246,0.02); border-color: rgba(255,255,255,0.05); }
          50% { box-shadow: 0 0 30px rgba(59,130,246,0.2), inset 0 0 20px rgba(59,130,246,0.08); border-color: rgba(59,130,246,0.3); }
          100% { box-shadow: 0 0 15px rgba(59,130,246,0.05), inset 0 0 10px rgba(59,130,246,0.02); border-color: rgba(255,255,255,0.05); }
        }
        .animate-glow-pulse {
          animation: glow-pulse 3s infinite ease-in-out;
        }
      ` }} />

      {/* Background Global Dinâmico */}
      <div
        className="fixed inset-0 z-[-1] transition-all duration-1000 ease-in-out bg-[#0a0a0a]"
        style={{
          backgroundImage: currentBg ? `url(${currentBg})` : 'none',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundAttachment: 'fixed',
          filter: currentBg ? `brightness(${isIdle ? 0.8 : 0.4})` : 'none',
        }}
      />

      {/* OVERLAY DO MODO DESCANSO (SCREENSAVER DIGITAL SIGNAGE) */}
      <AnimatePresence>
        {isIdle && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1 }}
            className="fixed inset-0 z-[10] pointer-events-none flex flex-col justify-center overflow-hidden"
          >
            {/* Letreiro Gigante Fundo */}
            <div className="absolute inset-0 flex flex-col justify-center gap-10 opacity-[0.03]">
              <InfiniteMarquee speed={100}>
                <span className="text-[12vw] font-black uppercase tracking-tighter text-white pr-16 whitespace-nowrap">{(me.shopName || 'FLOW').toUpperCase()}</span>
                <span className="text-[12vw] font-black uppercase tracking-tighter text-white pr-16 whitespace-nowrap">{(me.shopName || 'FLOW').toUpperCase()}</span>
              </InfiniteMarquee>
              <InfiniteMarquee speed={120} reverse>
                <span className="text-[12vw] font-black uppercase tracking-tighter text-transparent [-webkit-text-stroke:2px_white] pr-16 whitespace-nowrap">CONTROLE ABSOLUTO</span>
                <span className="text-[12vw] font-black uppercase tracking-tighter text-transparent [-webkit-text-stroke:2px_white] pr-16 whitespace-nowrap">CONTROLE ABSOLUTO</span>
              </InfiniteMarquee>
              <InfiniteMarquee speed={90}>
                <span className="text-[12vw] font-black uppercase tracking-tighter text-white pr-16 whitespace-nowrap">{(me.shopName || 'FLOW').toUpperCase()}</span>
                <span className="text-[12vw] font-black uppercase tracking-tighter text-white pr-16 whitespace-nowrap">{(me.shopName || 'FLOW').toUpperCase()}</span>
              </InfiniteMarquee>
            </div>

            <AnimatePresence mode="wait">
              {/* Fase 1: Produtos */}
              {idlePhase === 'products' && (
                <motion.div
                  key="products-phase"
                  initial={{ opacity: 0, y: 50 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 50 }}
                  transition={{ duration: 0.8 }}
                  className="absolute bottom-[8vh] left-0 right-0 z-20"
                >
                  <p className="text-center text-white/50 text-xs font-bold uppercase tracking-widest mb-6">Leve com você hoje</p>
                  <InfiniteMarquee speed={35}>
                    {(storeProducts || []).map((p, i) => (
                      <div key={i} className="w-56 h-72 mx-4 bg-[#111113]/80 backdrop-blur-xl border border-white/10 rounded-[30px] p-6 flex flex-col items-center justify-center gap-4 shadow-[0_20px_50px_rgba(0,0,0,0.5)] shrink-0 overflow-hidden relative">
                        {p.imageUrl ? (
                          <div className="absolute inset-0 opacity-20 bg-cover bg-center z-0" style={{ backgroundImage: `url(${p.imageUrl})` }} />
                        ) : null}
                        <div className="w-24 h-24 rounded-full border border-white/10 bg-[#18181b]/80 backdrop-blur-sm flex items-center justify-center mb-2 shadow-inner z-10 overflow-hidden">
                          <ProductThumb url={p.imageUrl} name={p.name} size={40} />
                        </div>
                        <h3 className="text-lg font-bold text-center whitespace-normal leading-tight text-white z-10">{p.name}</h3>
                        <span className="text-xl font-black text-[#22c55e] z-10">R$ {p.price.toFixed(2)}</span>
                      </div>
                    ))}
                  </InfiniteMarquee>
                </motion.div>
              )}

              {/* Fase 2: Portfólio + Assinatura Personalizada */}
              {idlePhase === 'photos' && galleryPhotos.length > 0 && (
                <motion.div
                  key="photos-phase"
                  className="absolute inset-0 z-20 flex"
                >
                  <motion.div
                    initial={{ opacity: 0, x: -50 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -50 }}
                    transition={{ duration: 0.8 }}
                    className="absolute top-0 bottom-0 left-[5vw] lg:left-[10vw] w-[260px] py-24 flex flex-col"
                  >
                    <p className="text-center text-white/50 text-xs font-bold uppercase tracking-widest mb-6">Trabalhos de {me.name.split(' ')[0]}</p>
                    <InfiniteMarquee speed={25} vertical reverse>
                      {galleryPhotos.map((photo, i) => (
                        <div key={i} className="w-full h-72 rounded-[30px] overflow-hidden border border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.5)] shrink-0">
                          <img src={photo.url} alt="" className="w-full h-full object-cover" />
                        </div>
                      ))}
                    </InfiniteMarquee>
                  </motion.div>

                  {/* Assinatura Dinâmica na Direita */}
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9, x: 50 }}
                    animate={{ opacity: 1, scale: 1, x: 0 }}
                    exit={{ opacity: 0, scale: 0.9, x: 50 }}
                    transition={{ duration: 1, delay: 0.5 }}
                    className="absolute right-[5vw] lg:right-[10vw] bottom-[15vh] flex flex-col items-end"
                  >
                    <span className="text-white/40 text-[10px] tracking-[0.4em] uppercase mb-2">Arte por</span>
                    <div className="font-signature text-5xl md:text-7xl text-white/90 drop-shadow-[0_0_30px_rgba(255,255,255,0.4)] leading-none">
                      {me.name}
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>

          </motion.div>
        )}
      </AnimatePresence>

      <div className="p-4 md:p-6 lg:p-8">
        <AnimatePresence>
          {particles.map(p => (
            <FloatingParticle key={p.id} x={p.x} y={p.y} text={p.text} />
          ))}
        </AnimatePresence>

        <motion.div
          className="max-w-7xl mx-auto pb-24 lg:pb-0 relative"
          variants={containerVariants}
          initial="hidden"
          animate="show"
        >
          {/* Header */}
          <motion.div
            animate={{ y: isIdle ? -50 : 0, opacity: isIdle ? 0 : 1 }}
            transition={idleTransition}
            style={{ pointerEvents: isIdle ? 'none' : 'auto' }}
            className="flex flex-wrap items-center justify-between gap-4 mb-6 lg:mb-8"
          >
            <Link to="/minha-area" className="flex items-center gap-2 text-white/80 hover:text-white transition-colors px-4 py-2 rounded-full border border-white/10 bg-[#18181b]/80 backdrop-blur-md">
              <ArrowLeft size={16} />
              <span className="text-xs font-semibold uppercase tracking-wider hidden sm:block">Minha Área</span>
            </Link>

            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <div className="relative">
                <button
                  onClick={() => setShowBgPicker(!showBgPicker)}
                  className="flex items-center gap-2 bg-white/5 hover:bg-white/10 border border-white/10 text-white px-3 py-1.5 rounded-full transition-colors backdrop-blur-md"
                >
                  <Wallpaper size={14} />
                  <span className="text-[10px] font-bold uppercase tracking-wide hidden sm:block">Fundo</span>
                </button>

                <AnimatePresence>
                  {showBgPicker && (
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.9 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.9 }}
                      className="absolute right-0 top-full mt-2 bg-[#111113]/95 border border-white/10 backdrop-blur-xl p-3 rounded-2xl shadow-2xl z-50 flex gap-2 w-max"
                    >
                      {backgroundOptions.map((bg, idx) => (
                        <div
                          key={idx}
                          onClick={() => { setCurrentBg(bg); setShowBgPicker(false); }}
                          className={`w-12 h-12 rounded-xl cursor-pointer border-2 transition-all overflow-hidden ${currentBg === bg ? 'border-[#3b82f6] scale-110' : 'border-transparent hover:border-white/30'}`}
                        >
                          {bg ? (
                            <img src={bg} alt={`Fundo ${idx}`} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full bg-[#0a0a0a]" />
                          )}
                        </div>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="flex items-center gap-2 bg-[#3b82f6] text-white px-3 sm:px-4 py-1.5 rounded-full shadow-[0_0_15px_rgba(59,130,246,0.3)]">
                <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wide">Em Atendimento</span>
              </div>
            </div>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 lg:gap-8 relative">

            {/* COLUNA ESQUERDA */}
            <div className="md:col-span-5 xl:col-span-4 flex flex-col gap-6">

              {/* 1. Timer - Destaque quando idle */}
              <motion.div
                animate={{
                  scale: isIdle ? 1.05 : 1,
                  y: isIdle ? '10vh' : 0,
                  x: isIdle ? '15vw' : 0,
                  opacity: idlePhase === 'photos' ? 0 : 1,
                  zIndex: 100,
                }}
                transition={idleTransition}
                style={{ pointerEvents: idlePhase === 'photos' ? 'none' : 'auto' }}
                className="relative"
              >
                <TiltGlassCard isIdle={isIdle} className={`flex flex-col items-center justify-center py-12 ${isIdle ? 'bg-black/60 border-white/0 shadow-[0_30px_60px_rgba(0,0,0,0.8)] backdrop-blur-2xl' : ''}`}>
                  <motion.div animate={{ opacity: isIdle ? 0 : 1 }} transition={idleTransition}>
                    <SectionLabel><Clock size={14} /> Tempo Decorrido</SectionLabel>
                  </motion.div>

                  <motion.div
                    className="text-6xl md:text-7xl font-bold tabular-nums drop-shadow-lg"
                    key={timer.formatted}
                    initial={{ opacity: 0.8, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ type: 'spring', stiffness: 200, damping: 10 }}
                  >
                    {timer.formatted}
                  </motion.div>
                </TiltGlassCard>
              </motion.div>

              {/* 2 e 3. Info do Cliente e Portfólio - Somem pro lado quando idle */}
              <motion.div
                animate={{ x: isIdle ? -50 : 0, opacity: isIdle ? 0 : 1 }}
                transition={idleTransition}
                style={{ pointerEvents: isIdle ? 'none' : 'auto' }}
                className="flex flex-col gap-6"
              >
                <TiltGlassCard>
                  <SectionLabel><User size={14} /> Detalhes do Agendamento</SectionLabel>
                  <div className="flex items-center gap-4 mb-6">
                    <div className="w-14 h-14 rounded-full bg-white/10 flex items-center justify-center border border-white/10 shadow-[0_0_15px_rgba(255,255,255,0.05)] overflow-hidden">
                      {appointment.clientPhotoUrl ? (
                        <img src={appointment.clientPhotoUrl} alt={appointment.clientName} className="w-full h-full object-cover" />
                      ) : (
                        <User size={24} className="text-white/60" />
                      )}
                    </div>
                    <div>
                      <h3 className="text-xl font-bold">{appointment.clientName || 'Cliente'}</h3>
                      {appointment.clientPhone && (
                        <p className="text-white/60 flex items-center gap-1 text-xs mt-1">
                          <Phone size={10} /> {appointment.clientPhone}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="bg-[#18181b]/50 rounded-2xl p-4 border border-white/5 hover:border-white/10 transition-colors">
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-xs text-white/60">Serviço Principal</span>
                      <span className="text-xs text-white/60">{new Date(appointment.scheduledAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="font-semibold text-sm">{appointment.serviceName}</span>
                      <span className="font-bold text-[#3b82f6] drop-shadow-[0_0_10px_rgba(59,130,246,0.3)]">R$ {appointment.servicePrice.toFixed(2)}</span>
                    </div>

                    {extraServiceItems.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-white/5 space-y-2">
                        {extraServiceItems.map(item => (
                          <div key={item.id} className="flex justify-between items-center">
                            <span className="text-xs text-white/70">+ {item.name}</span>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold text-[#3b82f6]">R$ {item.finalPrice.toFixed(2)}</span>
                              <button
                                onClick={() => removeSaleMutation.mutate(item.id)}
                                disabled={actingItemId === item.id}
                                className="w-5 h-5 rounded-full bg-white/10 flex items-center justify-center hover:bg-red-500/30 transition-colors disabled:opacity-50"
                              >
                                {actingItemId === item.id ? <Loader2 size={9} className="animate-spin" /> : <X size={9} />}
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {!quickServiceOpen ? (
                      <button
                        onClick={() => setQuickServiceOpen(true)}
                        className="w-full flex items-center justify-center gap-2 py-2 mt-3 rounded-xl border border-dashed border-white/20 text-xs font-semibold text-white/60 hover:text-white hover:border-[#3b82f6] hover:bg-[#3b82f6]/10 transition-colors active:scale-[0.98]"
                      >
                        <Plus size={12} /> Adicionar Serviço Rápido
                      </button>
                    ) : (
                      <div className="mt-3 pt-3 border-t border-white/5">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[10px] font-bold uppercase tracking-widest text-white/50">Escolher serviço</span>
                          <button onClick={() => setQuickServiceOpen(false)} className="text-white/40 hover:text-white">
                            <X size={12} />
                          </button>
                        </div>
                        <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                          {!services?.length ? (
                            <p className="text-xs text-center py-3" style={{ color: 'var(--text-faint)' }}>Carregando...</p>
                          ) : services.filter(s => s.id !== appointment.serviceId).map(s => (
                            <button
                              key={s.id}
                              onClick={() => sellServiceMutation.mutate(s.id)}
                              disabled={sellServiceMutation.isPending}
                              className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs transition-colors disabled:opacity-50"
                              style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}
                            >
                              <span className="text-white/80">{s.name}</span>
                              <span className="font-bold text-[#3b82f6]">R$ {s.price.toFixed(2)}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </TiltGlassCard>

                {galleryPhotos.length > 0 && (
                  <TiltGlassCard>
                    <div className="flex items-center justify-between mb-4">
                      <SectionLabel className="!mb-0"><ImageIcon size={14} /> Meu Portfólio</SectionLabel>
                      <button
                        onClick={() => setShowGallery(true)}
                        className="text-[10px] font-bold uppercase tracking-widest bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-full transition-colors flex items-center gap-1 active:scale-95"
                      >
                        Ver Galeria
                      </button>
                    </div>

                    <div className="flex gap-3 overflow-x-auto pb-2 snap-x [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                      {galleryPhotos.slice(0, 8).map((photo, idx) => (
                        <motion.div
                          key={photo.id}
                          onClick={() => setShowGallery(true)}
                          whileHover={{ scale: 1.05, rotate: idx % 2 === 0 ? 2 : -2, zIndex: 10 }}
                          whileTap={{ scale: 0.95 }}
                          className="min-w-[100px] h-[100px] rounded-2xl overflow-hidden shrink-0 snap-center border border-white/10 relative cursor-pointer group shadow-lg hover:shadow-[0_0_20px_rgba(255,255,255,0.2)] transition-shadow"
                        >
                          <img src={photo.url} alt="" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-center pb-2">
                            <span className="text-[10px] font-bold text-white uppercase tracking-wider">Ampliar</span>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  </TiltGlassCard>
                )}
              </motion.div>

            </div>

            {/* COLUNA DIREITA - Some pro outro lado quando idle */}
            <motion.div
              animate={{ x: isIdle ? 100 : 0, opacity: isIdle ? 0 : 1 }}
              transition={idleTransition}
              style={{ pointerEvents: isIdle ? 'none' : 'auto' }}
              className="md:col-span-7 xl:col-span-8 flex flex-col gap-6 h-full"
            >

              {/* 4. PDV Rápido */}
              <TiltGlassCard className="flex-1 flex flex-col min-h-[500px]">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                  <SectionLabel className="!mb-0"><ShoppingCart size={14} /> Produtos</SectionLabel>
                  <div className="relative">
                    <Search size={14} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-white/40" />
                    <input
                      type="text"
                      placeholder="Buscar produto..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="bg-[#18181b] border border-white/10 rounded-full py-1.5 pl-9 pr-4 text-xs text-white placeholder-white/40 focus:outline-none focus:border-[#3b82f6] transition-all w-full sm:w-48 focus:shadow-[0_0_15px_rgba(59,130,246,0.2)]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6 overflow-y-auto pr-2 max-h-[50vh] [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                  {(storeProducts || [])
                    .filter(p => p.stock > 0 && p.name.toLowerCase().includes(searchQuery.toLowerCase()))
                    .map(product => {
                      const inCart = cartItems.find(item => item.productId === product.id)?.quantity || 0;
                      return (
                        <div
                          key={product.id}
                          className="bg-[#18181b]/80 border border-white/5 rounded-[20px] p-3 flex flex-col group relative transition-all duration-500 hover:border-[#3b82f6]/50 hover:shadow-[0_0_25px_rgba(59,130,246,0.15)] hover:-translate-y-1"
                        >
                          <div className="absolute inset-0 rounded-[20px] bg-gradient-to-b from-[#3b82f6]/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />

                          <div className="w-full h-28 shrink-0 rounded-xl border border-white/5 bg-[#111113] flex items-center justify-center mb-3 relative overflow-hidden transition-transform duration-300 group-hover:scale-[1.03] shadow-inner">
                            <ProductThumb
                              url={product.imageUrl}
                              name={product.name}
                              size={24}
                              iconClassName="text-white/20 group-hover:text-[#3b82f6] transition-colors"
                              imgClassName="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity"
                            />
                            <div className="absolute top-2 left-2 flex items-center gap-1 z-10">
                              <span className="text-[8px] font-semibold bg-black/60 backdrop-blur-md px-1.5 py-0.5 rounded text-white/90 border border-white/10 shadow-[0_0_10px_rgba(0,0,0,0.5)]">
                                EST: {product.stock}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-col flex-1 relative z-10">
                            <h4 className="font-semibold text-sm leading-tight text-white mb-1 group-hover:text-[#3b82f6] transition-colors">{product.name}</h4>
                            <span className="font-bold text-sm text-[#3b82f6] drop-shadow-[0_0_8px_rgba(59,130,246,0.3)]">R$ {product.price.toFixed(2)}</span>

                            <button
                              onClick={(e) => handleAddWithEffect(e, product)}
                              disabled={sellMutation.isPending}
                              className="mt-4 w-full py-2 rounded-full border border-white/10 text-xs font-semibold text-white/80 hover:bg-[#3b82f6] hover:border-[#3b82f6] hover:text-white transition-all active:scale-95 hover:shadow-[0_0_15px_rgba(59,130,246,0.4)] disabled:opacity-50"
                            >
                              ADICIONAR {inCart > 0 && `(${inCart})`}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>

                {/* Carrinho */}
                <AnimatePresence>
                  {cartItems.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="border-t border-white/10 pt-5 mt-auto"
                    >
                      <div className="flex items-center justify-between mb-4">
                        <SectionLabel className="!mb-0">Carrinho ({cartItems.reduce((a, b) => a + b.quantity, 0)})</SectionLabel>
                      </div>

                      <div className="space-y-2 max-h-[25vh] overflow-y-auto pr-2 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                        {cartItems.map(item => (
                          <motion.div
                            layout
                            key={item.id}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="flex items-center justify-between bg-[#18181b]/80 p-3 rounded-xl border border-white/5 hover:border-[#3b82f6]/30 transition-colors group"
                          >
                            <div className="flex-1 min-w-0 pr-4">
                              <p className="font-semibold text-sm truncate group-hover:text-[#3b82f6] transition-colors">{item.quantity}x {item.name}</p>
                              {productCommissionPercent > 0 && (
                                <p className="text-[10px] text-[#22c55e] mt-0.5">
                                  + R$ {(item.finalPrice * (productCommissionPercent / 100)).toFixed(2)} comissão
                                </p>
                              )}
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                              <span className="font-bold text-sm text-[#3b82f6] drop-shadow-[0_0_8px_rgba(59,130,246,0.3)]">R$ {item.finalPrice.toFixed(2)}</span>
                              <button
                                onClick={() => removeSaleMutation.mutate(item.id)}
                                disabled={actingItemId === item.id}
                                className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center hover:bg-red-500/30 transition-colors active:scale-95 disabled:opacity-50"
                              >
                                {actingItemId === item.id ? <Loader2 size={10} className="animate-spin" /> : <Trash2 size={10} />}
                              </button>
                            </div>
                          </motion.div>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Finalização Integrada ao PDV */}
                <div className="mt-6 pt-6 border-t border-white/10">
                  <div className="flex flex-col xl:flex-row items-center justify-between gap-4 bg-[#18181b]/60 border border-white/5 rounded-2xl p-4 transition-colors hover:border-[#3b82f6]/30 shadow-lg">
                    <div className="w-full xl:w-auto flex justify-between xl:flex-col items-center xl:items-start">
                      <p className="text-white/60 text-xs font-semibold mb-0 xl:mb-1">Total do Atendimento</p>
                      <div className="flex items-center gap-3">
                        <h2 className="text-2xl font-bold text-white drop-shadow-[0_0_15px_rgba(255,255,255,0.2)]">R$ {grandTotal.toFixed(2)}</h2>
                        {totalCommission > 0 && (
                          <span className="text-[#22c55e] font-semibold text-[10px] bg-[#22c55e]/10 px-2 py-1 rounded-md">
                            + R$ {totalCommission.toFixed(2)}
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      onClick={() => setFinalizeModalOpen(true)}
                      className="w-full xl:w-auto bg-[#3b82f6] hover:bg-[#2563eb] text-white px-8 py-3.5 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 active:scale-95 shadow-[0_0_20px_rgba(59,130,246,0.3)] disabled:opacity-60"
                    >
                      {completeMutation.isPending ? <Loader2 size={18} className="animate-spin" /> : <CheckCircle2 size={18} />}
                      FINALIZAR
                    </button>
                  </div>
                </div>

              </TiltGlassCard>
            </motion.div>

          </div>

        </motion.div>
      </div>

      {/* POP-UP (MODAL) DA GALERIA */}
      <AnimatePresence>
        {showGallery && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
            onClick={() => setShowGallery(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-[#111113] border border-white/10 rounded-3xl w-full max-w-4xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden relative"
              onClick={e => e.stopPropagation()}
            >
              <div className="p-6 border-b border-white/5 flex items-center justify-between bg-[#18181b]/50">
                <h2 className="text-xl font-bold flex items-center gap-2"><ImageIcon className="text-[#3b82f6]" size={20} /> Portfólio de {me.name}</h2>
                <button onClick={() => setShowGallery(false)} className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/20 flex items-center justify-center transition-colors">
                  <X size={16} className="text-white/80" />
                </button>
              </div>
              <div className="p-6 overflow-y-auto grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                {galleryPhotos.map((photo) => (
                  <div key={photo.id} className="aspect-square rounded-2xl overflow-hidden border border-white/5 relative group cursor-pointer">
                    <img src={photo.url} alt="" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" />
                  </div>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODAL: RESUMO DO ATENDIMENTO */}
      <AnimatePresence>
        {finalizeModalOpen && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
            onClick={() => setFinalizeModalOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="bg-[#111113] border border-white/10 rounded-3xl w-full max-w-sm shadow-2xl overflow-hidden relative"
              onClick={e => e.stopPropagation()}
            >
              <div className="p-5 border-b border-white/5 flex items-center justify-between bg-[#18181b]/50">
                <h2 className="text-base font-bold text-white">Resumo do atendimento</h2>
                <button onClick={() => setFinalizeModalOpen(false)} className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/20 flex items-center justify-center transition-colors">
                  <X size={14} className="text-white/80" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-white/50">Cliente</span>
                  <span className="text-white font-semibold">{appointment.clientName || 'Cliente'}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-white/50">Serviço</span>
                  <span className="text-white font-semibold">{appointment.serviceName}</span>
                </div>
                {extraServiceItems.map(item => (
                  <div key={item.id} className="flex items-center justify-between text-xs">
                    <span className="text-white/50">+ {item.name}</span>
                    <span className="text-white font-semibold">R$ {item.finalPrice.toFixed(2)}</span>
                  </div>
                ))}
                {cartItems.map(item => (
                  <div key={item.id} className="flex items-center justify-between text-xs">
                    <span className="text-white/50">{item.quantity}x {item.name}</span>
                    <span className="text-white font-semibold">R$ {item.finalPrice.toFixed(2)}</span>
                  </div>
                ))}
                <div className="flex items-center justify-between text-xs pt-1">
                  <span className="text-white/50">Valor total</span>
                  <span className="text-white font-bold">R$ {grandTotal.toFixed(2)}</span>
                </div>

                <div className="rounded-xl p-3 space-y-2" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-white/50">Divisão dos serviços</span>
                    <span className="text-white/70">{effectiveCommissionPercent.toFixed(0)}% profissional</span>
                  </div>
                  {productsTotal > 0 && (
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-white/50">Comissão nos produtos</span>
                      <span className="text-[#22c55e]">R$ {productCommissionAmount.toFixed(2)} ({productCommissionPercent}%)</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-white/50">Valor da barbearia</span>
                    <span className="text-white/90 font-semibold">R$ {shopTotalAmount.toFixed(2)}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm pt-1 border-t border-white/5">
                    <span className="text-[#22c55e] font-bold">Seu valor</span>
                    <span className="text-[#22c55e] font-black">R$ {professionalTotalAmount.toFixed(2)}</span>
                  </div>
                  {effectiveCommissionPercent === 0 && (
                    <p className="text-[10px] text-amber-400/80 pt-1">Sua comissão em serviços ainda não foi configurada pela barbearia (0%). Fala com o dono pra ajustar.</p>
                  )}
                </div>

                <div>
                  <p className="text-[10px] uppercase tracking-widest font-black text-white/50 mb-2">Quem recebeu o pagamento?</p>
                  <div className="grid grid-cols-3 gap-2">
                    {([
                      { value: 'Shop' as const, label: 'Barbearia' },
                      { value: 'Professional' as const, label: 'Você' },
                      { value: 'App' as const, label: 'App' },
                    ]).map(opt => (
                      <button
                        key={opt.value}
                        onClick={() => setPaymentReceivedBy(opt.value)}
                        className="py-2 rounded-lg text-[11px] font-semibold transition-all"
                        style={{
                          background: paymentReceivedBy === opt.value ? 'rgba(59,130,246,0.2)' : 'rgba(255,255,255,0.03)',
                          border: `1px solid ${paymentReceivedBy === opt.value ? '#3b82f6' : 'rgba(255,255,255,0.08)'}`,
                          color: paymentReceivedBy === opt.value ? '#fff' : 'rgba(255,255,255,0.6)',
                        }}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="p-5 border-t border-white/5">
                <button
                  onClick={() => completeMutation.mutate()}
                  disabled={completeMutation.isPending}
                  className="w-full bg-[#3b82f6] hover:bg-[#2563eb] text-white py-3.5 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 active:scale-95 disabled:opacity-60"
                >
                  {completeMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                  Confirmar conclusão
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}