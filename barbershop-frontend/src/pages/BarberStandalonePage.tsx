import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MapPin, Clock, MessageCircle, Scissors, Calendar, CheckCircle,
  Star, Phone, Share2, ArrowLeft, Sparkles, Award, Image,
  ChevronRight, X, Zap, ShoppingBag, Package, ArrowRight, Settings, AlignLeft, User, Ticket,
  Gift, Loader2, Navigation, Crosshair, LogOut, Bell
} from 'lucide-react';
import { barbersApi, appointmentsApi, couponsApi, reviewsApi, upsellsApi, loyaltyApi } from '../api/services';
import type { UserCouponItem } from '../api/services';
import { CouponTicket } from '../components/CouponTicket';
import { ReviewPrompt } from '../components/ReviewPrompt';
import { FidelixCard } from '../components/FidelixCard';
import { api } from '../api/client';
import { useAuth } from '../contexts/AuthContext';
import { format, addDays, startOfDay } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { ShoppingBag as ShoppingBagIcon, X as XIcon, ChevronRight as ChevronRightIcon, CheckCircle as CheckCircleIcon, Clock as ClockIcon, Calendar as CalendarIcon, User as UserIcon, Star as StarIcon, Ticket as TicketIcon, Tag as TagIcon } from 'lucide-react';
import toast from 'react-hot-toast';
import type { Service } from '../types';
import { GlassButton } from '../components/ui/glass-button';
import { BookingFlowModal } from '../components/BookingFlowModal';
import { AuthPopup } from '../components/auth/AuthPopup';
import { MyAppointmentsPanel } from '../components/appointments/MyAppointmentsPanel';
import { registerAppointmentsPanel } from '../utils/appointmentsPanelBus';
import { NotificationsPanel } from '../components/ui/NotificationsPanel';
import { RecurringBookingPanel } from '../components/loyalty/RecurringBookingPanel';

const EASE = [0.22, 1, 0.36, 1] as [number, number, number, number];

// Mapeamento: fundo mobile → fundo desktop (PC)
const BG_MOBILE_TO_PC: Record<string, string> = {
  '/packs/catalog/Fundo/custom_pack_3.jpg': '/packs/catalog/Fundo/custom_pack_2.jpg',
  '/packs/catalog/Fundo/custom_pack_5.jpg': '/packs/catalog/Fundo/custom_pack_4.jpg',
  '/packs/catalog/Fundo/custom_pack_7.png': '/packs/catalog/Fundo/custom_pack_6.jpg',
  '/packs/catalog/Fundo/custom_pack_9.jpg': '/packs/catalog/Fundo/custom_pack_8.jpg',
  '/packs/catalog/Fundo/custom_pack_11.jpg': '/packs/catalog/Fundo/custom_pack_10.jpg',
};

function getResponsiveBg(mobileUrl: string): string {
  if (typeof window === 'undefined') return mobileUrl;
  const isDesktop = window.innerWidth >= 768;
  return isDesktop ? (BG_MOBILE_TO_PC[mobileUrl] || mobileUrl) : mobileUrl;
}

function getServiceImage(serviceName: string, catalogStyleRaw: string, customImageUrl?: string): string {
  if (customImageUrl && !customImageUrl.includes('/service_') && !customImageUrl.includes('/packs/') && !customImageUrl.includes('neon_barber_banner.png')) {
    return customImageUrl;
  }

  const style = (catalogStyleRaw || 'neon').split('|')[0] || 'neon';
  const name = serviceName.toLowerCase();
  
  let file = 'corte.png';
  if (name.includes('combo') || (name.includes('corte') && name.includes('barba'))) {
    file = 'combo.png';
  } else if (name.includes('degradê') || name.includes('degrade') || name.includes('fade')) {
    file = 'degrade.png';
  } else if (name.includes('corte') || name.includes('cabelo')) {
    file = 'corte.png';
  } else if (name.includes('barba') || name.includes('barbear')) {
    file = 'barba.png';
  } else if (name.includes('sobrancelha') || name.includes('design')) {
    file = 'sobrancelha.png';
  } else if (name.includes('pigmentação') || name.includes('pigmentacao')) {
    file = 'pigmentacao.png';
  } else if (name.includes('hidratação') || name.includes('hidratacao') || name.includes('lavar')) {
    file = 'hidratacao.png';
  } else if (name.includes('relaxamento') || name.includes('alisamento')) {
    file = 'relaxamento.png';
  } else if (name.includes('platinado') || name.includes('descolorir')) {
    file = 'platinado.png';
  } else if (name.includes('luzes') || name.includes('mechas')) {
    file = 'luzes.png';
  } else if (name.includes('nevou') || name.includes('neve')) {
    file = 'nevou.png';
  } else if (name.includes('selagem') || name.includes('progressiva') || name.includes('escova')) {
    file = 'selagem.png';
  }

  const supportedPacks = ['neon', 'neon 2', 'human', 'minimalist', 'vintage', 'Urban-Street', 'Luzes-Premium-Gold'];
  const finalStyle = supportedPacks.includes(style) ? style : 'neon';

  // Fallbacks para packs incompletos
  if (finalStyle === 'minimalist' || finalStyle === 'vintage') {
    if (file !== 'corte.png' && file !== 'barba.png' && file !== 'combo.png') {
      file = file.includes('barba') ? 'barba.png' : 'corte.png';
    }
  }
  
  if (finalStyle === 'human') {
    if (file !== 'corte.png' && file !== 'barba.png' && file !== 'combo.png' && file !== 'sobrancelha.png') {
      file = file.includes('barba') ? 'barba.png' : 'corte.png';
    }
  }

  return `/packs/catalog/${finalStyle}/${file}`;
}


const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: (i: number) => ({
    opacity: 1, y: 0,
    transition: { delay: i * 0.08, duration: 0.55, ease: EASE },
  }),
};

const scaleIn = {
  hidden: { opacity: 0, scale: 0.92 },
  visible: (i: number) => ({
    opacity: 1, scale: 1,
    transition: { delay: i * 0.06, duration: 0.45, ease: EASE },
  }),
};

const stagger = {
  visible: { transition: { staggerChildren: 0.06 } },
};

const PRODUCT_CATEGORY_ICONS: Record<string, string> = {
  Cuidados: '🧴', Ferramentas: '✂️', Acessorios: '🎩', Outros: '📦',
};

const SERVICE_ICONS: Record<string, string> = {
  corte: '✂️', barba: '🪒', combo: '💈', sobrancelha: '👁️',
  pigmentação: '🎨', hidratação: '💧', platinado: '⚡', relaxamento: '🧴',
};

function getServiceIcon(name: string): string {
  const lower = name.toLowerCase();
  for (const [key, icon] of Object.entries(SERVICE_ICONS)) {
    if (lower.includes(key)) return icon;
  }
  return '✂️';
}

const PREVIEW_BARBER = {
  id: 'preview',
  shopName: 'Barbearia Dom Rafael',
  barberName: 'Rafael',
  description: 'Cortes modernos com atendimento premium. Degradê, barba e combo com toalha quente.',
  address: 'Rua Augusta, 1200 — Jundiaí, SP',
  phone: '11999999999',
  accentColor: '#4D9EFF',
  averageRating: 4.9,
  totalReviews: 127,
  profilePhotoUrl: null as string | null,
  logoUrl: null as string | null,
  isVerified: true,
  specialties: 'Degradê, Barba, Platinado, Pigmentação',
  openingHours: 'Seg-Sáb 09:00–20:00',
  services: [
    { id: '1', name: 'Corte Degradê', price: 50, duration: 40, description: 'Estilo degradê moderno navalhado', imageUrl: '/service_corte_1783792070562.png' as string | null },
    { id: '2', name: 'Barba Completa', price: 40, duration: 30, description: 'Alinhamento com toalha quente', imageUrl: '/service_barba_1783792102343.png' as string | null },
  ],
  photos: [] as { id: string; url: string; description?: string }[],
  products: [
    { id: 'p1', name: 'Pomada Matte', price: 45, imageUrl: '/product_pomada_1783794054424.png', category: 'Cuidados', description: 'Fixação forte, acabamento seco' },
    { id: 'p2', name: 'Óleo para Barba', price: 38, imageUrl: '/product_oleo_barba_1783794082532.png', category: 'Cuidados', description: 'Hidratação e brilho natural' },
  ],
};

const MOCK_BARBERS: Record<string, typeof PREVIEW_BARBER> = {
  '1': {
    id: '1',
    shopName: 'Flow Premium Barber',
    barberName: 'Carlos Silva',
    description: 'A barbearia conceito do Clube Flow. Cortes premium, barba alinhada e toalha quente.',
    address: 'Rua Anhangabaú, 450 — Jundiaí, SP',
    phone: '11999999991',
    accentColor: '#00D5FF',
    averageRating: 4.9,
    totalReviews: 124,
    profilePhotoUrl: 'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&q=80&w=200',
    logoUrl: null,
    isVerified: true,
    specialties: 'Degradê, Barba, Pigmentação',
    openingHours: 'Seg-Sáb 09:00–20:00',
    services: [
      { id: '1', name: 'Corte Degradê Premium', price: 45, duration: 40, description: 'Estilo degradê moderno navalhado', imageUrl: '/service_corte_1783792070562.png' },
      { id: '2', name: 'Barba Completa', price: 35, duration: 30, description: 'Alinhamento com toalha quente e massagem', imageUrl: '/service_barba_1783792102343.png' },
      { id: '3', name: 'Combo Corte + Barba', price: 75, duration: 60, description: 'O pacote completo de cuidados', imageUrl: null },
    ],
    photos: [],
    products: [
      { id: 'p1', name: 'Pomada Matte Flow', price: 45, imageUrl: '/product_pomada_1783794054424.png', category: 'Cuidados', description: 'Fixação forte, acabamento seco' },
      { id: 'p2', name: 'Óleo para Barba Flow', price: 38, imageUrl: '/product_oleo_barba_1783794082532.png', category: 'Cuidados', description: 'Hidratação e brilho natural' },
    ],
  },
  '2': {
    id: '2',
    shopName: 'Barbearia Don Diego',
    barberName: 'Diego Rodrigues',
    description: 'Estilo tradicional com navalha afiada, toalha quente e cerveja gelada.',
    address: 'Rua de Vila Arens, 102 — Jundiaí, SP',
    phone: '11999999992',
    accentColor: '#4D9EFF',
    averageRating: 4.8,
    totalReviews: 98,
    profilePhotoUrl: 'https://images.unsplash.com/photo-1534751516642-a131ffd103fd?auto=format&fit=crop&q=80&w=200',
    logoUrl: null,
    isVerified: true,
    specialties: 'Navalhado, Sobrancelha, Barba',
    openingHours: 'Ter-Sáb 09:00–21:00',
    services: [
      { id: '1', name: 'Corte Clássico Don Diego', price: 40, duration: 35, description: 'Corte tradicional tesoura e máquina', imageUrl: '/service_corte_1783792070562.png' },
      { id: '2', name: 'Barboterapia da Casa', price: 30, duration: 30, description: 'Barba alinhada com óleos essenciais', imageUrl: '/service_barba_1783792102343.png' },
    ],
    photos: [],
    products: [],
  },
  '3': {
    id: '3',
    shopName: 'Studio V27',
    barberName: 'Marcus Vini',
    description: 'Estilo e atitude. Studio moderno voltado para o homem contemporâneo.',
    address: 'Avenida do Centro, 789 — Jundiaí, SP',
    phone: '11999999993',
    accentColor: '#ec4899',
    averageRating: 4.7,
    totalReviews: 84,
    profilePhotoUrl: 'https://images.unsplash.com/photo-1517832606299-7ae9b720a186?auto=format&fit=crop&q=80&w=200',
    logoUrl: null,
    isVerified: true,
    specialties: 'Platinado, Química, Risco',
    openingHours: 'Seg-Sáb 10:00–22:00',
    services: [
      { id: '1', name: 'Corte Artístico', price: 50, duration: 45, description: 'Corte com design personalizado e riscas', imageUrl: '/service_corte_1783792070562.png' },
      { id: '2', name: 'Platinado Global', price: 120, duration: 120, description: 'Descoloração global e matização platinada', imageUrl: null },
    ],
    photos: [],
    products: [],
  },
  '4': {
    id: '4',
    shopName: 'Corte Perfeito',
    barberName: 'Lucas Lima',
    description: 'Simplicidade, excelência e preço justo. O seu corte perfeito do dia a dia.',
    address: 'Rua do Jardim Samambaia, 88 — Jundiaí, SP',
    phone: '11999999994',
    accentColor: '#3b82f6',
    averageRating: 4.6,
    totalReviews: 62,
    profilePhotoUrl: 'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?auto=format&fit=crop&q=80&w=200',
    logoUrl: null,
    isVerified: true,
    specialties: 'Social, Degradê, Infantil',
    openingHours: 'Seg-Sáb 08:30–19:30',
    services: [
      { id: '1', name: 'Corte Simples', price: 35, duration: 30, description: 'Corte máquina ou tesoura clássico', imageUrl: '/service_corte_1783792070562.png' },
      { id: '2', name: 'Barba Express', price: 25, duration: 20, description: 'Aparado de barba rápido na máquina', imageUrl: '/service_barba_1783792102343.png' },
    ],
    photos: [],
    products: [],
  }
};

export function BarberStandalonePage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const isLivePreview = searchParams.get('preview') === '1';
  const isPreview = id === 'preview' || id === '1' || id === '2' || id === '3' || id === '4';
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [showAuthPopup, setShowAuthPopup] = useState(false);
  const [pendingAuthAction, setPendingAuthAction] = useState<(() => void) | null>(null);
  
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileName, setProfileName] = useState(user?.name ?? '');
  const [profilePhone, setProfilePhone] = useState(user?.phone ?? '');
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);

  useEffect(() => {
    if (user) {
      setProfileName(user.name ?? '');
      setProfilePhone(user.phone ?? '');
    }
  }, [user]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUpdatingProfile(true);
    try {
      await api.put('/users/profile', { name: profileName, phone: profilePhone });
      toast.success('Perfil atualizado com sucesso!');
      setShowProfileModal(false);
    } catch {
      toast.error('Erro ao atualizar perfil.');
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setShowProfileModal(false);
    toast.success('Você saiu da conta.');
  };

  const requireAuth = (action: () => void) => {
    if (user) { action(); return; }
    setPendingAuthAction(() => action);
    setShowAuthPopup(true);
  };

  const [previewOverrides, setPreviewOverrides] = useState<Record<string, any>>({});
  const openMyAppointmentsRef = useRef<() => void>(() => {});

  useEffect(() => {
    if (!isLivePreview) return;
    const handler = (e: MessageEvent) => {
      if (e.data?.type === 'flow-preview-update') {
        setPreviewOverrides(e.data.payload);
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [isLivePreview]);

  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [selectedDate, setSelectedDate] = useState(startOfDay(new Date()));
  const [showBooking, setShowBooking] = useState(false);
  const [activeSection, setActiveSection] = useState<'services' | 'portfolio' | 'reviews' | 'loja' | 'cupons'>('services');
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [showLoyaltyModal, setShowLoyaltyModal] = useState(false);

  // Estados da Loja / Carrinho / Checkout
  const [cart, setCart] = useState<{ product: any; quantity: number }[]>([]);
  const [showCartDrawer, setShowCartDrawer] = useState(false);
  const [selectedProductDetails, setSelectedProductDetails] = useState<any | null>(null);
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [checkoutStep, setCheckoutStep] = useState<'form' | 'payment' | 'success'>('form');
  const [checkoutForm, setCheckoutForm] = useState({
    name: '',
    phone: '',
    pickupOption: 'salon', // 'salon' | 'delivery'
    address: '',
  });
  const [simulatingPayment, setSimulatingPayment] = useState(false);
  // catalogStyle is now driven by backend

  const [showSplash, setShowSplash] = useState(!isLivePreview);
  const [showMyAppointments, setShowMyAppointments] = useState(false);
  useEffect(() => {
    openMyAppointmentsRef.current = () => requireAuth(() => setShowMyAppointments(true));
  });
  useEffect(() => {
    registerAppointmentsPanel(() => openMyAppointmentsRef.current());
    return () => registerAppointmentsPanel(null);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowSplash(false);
    }, 1500);
    return () => clearTimeout(timer);
  }, []);


  const { data: barberData, isLoading } = useQuery({
    queryKey: ['barber', id],
    queryFn: () => isPreview ? Promise.resolve(MOCK_BARBERS[id!] || PREVIEW_BARBER) : barbersApi.getById(id!) as any,
    enabled: !!id,
  });
  const barberBase = useMemo(() => barberData ? {
    ...barberData,
    services: (barberData.services || []).map((s: any) => ({
      ...s,
      imageUrl: getServiceImage(s.name, previewOverrides.catalogStyle || barberData?.catalogStyle || 'neon', s.imageUrl)
    }))
  } : null, [barberData, previewOverrides.catalogStyle, isPreview]);

  const barber = barberBase && isLivePreview && Object.keys(previewOverrides).length > 0
    ? { ...barberBase, ...previewOverrides }
    : barberBase;

  const { data: activeUpsells } = useQuery({
    queryKey: ['barber-upsells-standalone', id],
    queryFn: () => upsellsApi.getByBarber(id!),
    enabled: !isPreview && !!id,
  });
  const upsellByServiceId = useMemo(() => {
    const map = new Map<string, typeof activeUpsells extends (infer U)[] ? U : never>();
    (activeUpsells || []).forEach(u => { if (u.serviceId) map.set(u.serviceId, u); });
    return map;
  }, [activeUpsells]);

  const categories = ["Todos", ...Array.from(new Set(barber?.services?.map((s: any) => s.category || "Corte") || [])), ...(upsellByServiceId.size > 0 ? ["Oferta"] : [])];
  const filteredServices = useMemo(() => {
    const filtered = barber?.services?.filter((s: any) =>
      selectedCategory === "Todos" ||
      (selectedCategory === "Oferta" ? upsellByServiceId.has(s.id) : (s.category || "Corte") === selectedCategory)
    ) || [];
    const order: string[] = previewOverrides.serviceOrder || [];
    if (order.length === 0) return filtered;
    return [...filtered].sort((a: any, b: any) => {
      const ia = order.indexOf(a.id);
      const ib = order.indexOf(b.id);
      if (ia === -1 && ib === -1) return 0;
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
  }, [barber?.services, selectedCategory, previewOverrides.serviceOrder, upsellByServiceId]);

  const { data: reviewsData } = useQuery({
    queryKey: ['reviews', id],
    queryFn: () => isPreview ? Promise.resolve([
      { id: '1', rating: 5, comment: 'Melhor barbearia da cidade! Atendimento top.', clientName: 'João M.', createdAt: new Date().toISOString() },
      { id: '2', rating: 5, comment: 'Degradê perfeito, ambiente premium.', clientName: 'Lucas S.', createdAt: new Date().toISOString() },
    ]) : barbersApi.getReviews(id!) as any,
    enabled: !!id && activeSection === 'reviews',
  });
  const reviews = reviewsData as any;

  const qc = useQueryClient();
  const { data: myAppointments } = useQuery({
    queryKey: ['my-appointments'],
    queryFn: () => appointmentsApi.getMine(),
    enabled: !isPreview && !!user && activeSection === 'reviews',
  });
  const reviewableAppointment = (myAppointments || []).find(a => a.barberProfileId === id && a.status === 'Completed' && !a.hasReview);

  const [newReviewRating, setNewReviewRating] = useState(0);
  const [newReviewComment, setNewReviewComment] = useState('');

  const createReviewMutation = useMutation({
    mutationFn: () => reviewsApi.create(reviewableAppointment!.id, { rating: newReviewRating, comment: newReviewComment || undefined }),
    onSuccess: () => {
      toast.success('Obrigado pela sua avaliação!');
      setNewReviewRating(0);
      setNewReviewComment('');
      qc.invalidateQueries({ queryKey: ['reviews', id] });
      qc.invalidateQueries({ queryKey: ['my-appointments'] });
      qc.invalidateQueries({ queryKey: ['barber', id] });
    },
    onError: () => toast.error('Erro ao enviar avaliação.'),
  });
  const { data: activeCoupons } = useQuery({
    queryKey: ['coupons-active'],
    queryFn: () => couponsApi.getActive(),
    enabled: !isPreview && activeSection === 'cupons',
  });
  const { data: myCoupons } = useQuery({
    queryKey: ['my-coupons'],
    queryFn: () => couponsApi.getMyCoupons(),
    enabled: !isPreview && !!user,
  });
  const barberCoupons = (activeCoupons || []).filter(c => !c.targetBarberId || c.targetBarberId === id);
  const redeemedCouponIds = new Set((myCoupons || []).map((uc: UserCouponItem) => uc.couponId));
  const myApplicableCoupons = (myCoupons || []).filter(
    (uc: UserCouponItem) => uc.status === 0 && (!uc.coupon.targetBarberId || uc.coupon.targetBarberId === id)
  );

  const redeemMutation = useMutation({
    mutationFn: (couponId: string) => couponsApi.redeem(couponId),
    onSuccess: (res) => {
      if (res.success) { toast.success('Cupom resgatado!'); qc.invalidateQueries({ queryKey: ['my-coupons'] }); }
      else toast.error(res.message || 'Não foi possível resgatar.');
    },
    onError: () => toast.error('Erro ao resgatar cupom.'),
  });

  const generateMutation = useMutation({
    mutationFn: () => couponsApi.generateRandom(),
    onSuccess: (res) => {
      if (res.success) { toast.success(`Cupom surpresa: ${res.userCoupon?.coupon.title}!`); qc.invalidateQueries({ queryKey: ['my-coupons'] }); }
      else toast.error(res.message || 'Não foi possível gerar um cupom.');
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Erro ao gerar cupom.'),
  });
  const handleGenerateCoupon = () => {
    if (!user) { navigate('/login'); return; }
    generateMutation.mutate();
  };

  // Programa de Fidelidade — planos de mensalidade da própria barbearia (separado do Fidelix).
  const { data: loyaltyPlans } = useQuery({
    queryKey: ['loyalty-public-plans', id],
    queryFn: () => loyaltyApi.getPublicPlans(id!),
    enabled: !isPreview && !!id,
  });
  const { data: myLoyaltySubscriptions } = useQuery({
    queryKey: ['loyalty-my-subscriptions'],
    queryFn: () => loyaltyApi.getMySubscriptions(),
    enabled: !isPreview && !!user,
  });
  const myLoyaltySubForThisBarber = (myLoyaltySubscriptions || []).find(
    s => s.barberProfileId === id && (s.status === 'Active' || s.status === 'PendingPayment')
  );
  const subscribeLoyaltyMutation = useMutation({
    mutationFn: (planId: string) => loyaltyApi.subscribe(planId),
    onSuccess: () => {
      toast.success('Pedido enviado! Combine o pagamento com o barbeiro para ativar.');
      qc.invalidateQueries({ queryKey: ['loyalty-my-subscriptions'] });
    },
    onError: (err: any) => toast.error(err?.response?.data || err?.response?.data?.message || 'Erro ao assinar o plano.'),
  });

  const { data: productsData } = useQuery({
    queryKey: ['store-products-standalone', id],
    queryFn: () => isPreview ? Promise.resolve(PREVIEW_BARBER.products) : api.get('/store/products', { params: { featured: true, barberProfileId: id } }).then(r => r.data) as any,
    enabled: activeSection === 'loja',
  });
  const products = productsData as any;

  const allProductsQuery = useQuery({
    queryKey: ['store-products-all', id],
    queryFn: () => isPreview ? Promise.resolve(PREVIEW_BARBER.products) : api.get('/store/products', { params: { barberProfileId: id } }).then(r => r.data) as any,
    enabled: activeSection === 'loja',
  });
  const allProducts = allProductsQuery.data as any;

  const handleWhatsApp = async () => {
    if (!barber) return;
    const data = await barbersApi.getWhatsAppLink(id!);
    window.open(data.link, '_blank');
  };

  const handleOpenMap = () => {
    if (!barber) return;
    const query = encodeURIComponent([barber.address, barber.neighborhood, barber.city, barber.state].filter(Boolean).join(', ') || barber.shopName);
    window.open(`https://www.google.com/maps/search/?api=1&query=${query}`, '_blank');
  };

  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      await navigator.share({ title: barber?.shopName, url });
    } else {
      await navigator.clipboard.writeText(url);
      toast.success('Link copiado!');
    }
  };

  const nextDays = Array.from({ length: 7 }, (_, i) => addDays(startOfDay(new Date()), i));
  const specialtiesList = barber?.specialties?.split(',').map((s: string) => s.trim()).filter(Boolean) || [];

  const cartItemsCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const cartSubtotal = cart.reduce((acc, item) => acc + Number(item.product.price) * item.quantity, 0);

  const addToCart = (product: any) => {
    setCart(prev => {
      const existing = prev.find(item => item.product.id === product.id);
      if (existing) {
        toast.success(`Aumentou quantidade de ${product.name}!`);
        return prev.map(item =>
          item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      toast.success(`${product.name} adicionado ao carrinho!`);
      return [...prev, { product, quantity: 1 }];
    });
  };

  const updateCartQuantity = (productId: string, amount: number) => {
    setCart(prev => {
      return prev.map(item => {
        if (item.product.id === productId) {
          const newQty = item.quantity + amount;
          return newQty <= 0 ? null : { ...item, quantity: newQty };
        }
        return item;
      }).filter(Boolean) as any[];
    });
  };

  const removeFromCart = (productId: string) => {
    setCart(prev => prev.filter(item => item.product.id !== productId));
    toast.success('Produto removido do carrinho.');
  };

  const handleSimulatePayment = () => {
    if (!checkoutForm.name || !checkoutForm.phone) {
      toast.error('Preencha seu nome e telefone.');
      return;
    }
    setCheckoutStep('payment');
  };

  const handleConfirmSimulatedPayment = () => {
    setSimulatingPayment(true);
    setTimeout(() => {
      setSimulatingPayment(false);
      setCheckoutStep('success');
      setCart([]); // limpa carrinho após compra
      toast.success('Demonstração concluída (nenhum pagamento real foi processado).');
    }, 1500);
  };

  const accent = barber?.accentColor || '#4D9EFF';
  const getRgb = (hex: string) => {
    try {
      const clean = hex.replace('#', '');
      const num = parseInt(clean, 16);
      const r = (num >> 16) & 255;
      const g = (num >> 8) & 255;
      const b = num & 255;
      return `${r}, ${g}, ${b}`;
    } catch {
      return '200, 165, 90';
    }
  };
  const accentRgb = getRgb(accent);
  const lightBgs = ['#ffffff', '#f5f5f4', '#e7e5e4'];
  const effectiveBgColor = previewOverrides.pageBgColor ?? barber?.catalogStyle?.split('|')[2] ?? 'transparent';
  const isLightBg = lightBgs.includes(effectiveBgColor);

  const barberLat = barber?.latitude;
  const barberLng = barber?.longitude;

  const [userPos, setUserPos] = useState<{ lat: number; lng: number } | null>(null);
  const [locatingUser, setLocatingUser] = useState(false);

  const distanceKm = useMemo(() => {
    if (!userPos || !barberLat || !barberLng) return null;
    const R = 6371;
    const dLat = (barberLat - userPos.lat) * Math.PI / 180;
    const dLng = (barberLng - userPos.lng) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(userPos.lat * Math.PI / 180) * Math.cos(barberLat * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }, [userPos, barberLat, barberLng]);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) { toast.error('Seu navegador não suporta localização.'); return; }
    setLocatingUser(true);
    navigator.geolocation.getCurrentPosition(
      pos => { setUserPos({ lat: pos.coords.latitude, lng: pos.coords.longitude }); setLocatingUser(false); },
      () => { toast.error('Não foi possível obter sua localização.'); setLocatingUser(false); },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleOpenWaze = () => {
    if (!barberLat || !barberLng) return;
    window.open(`https://waze.com/ul?ll=${barberLat},${barberLng}&navigate=yes`, '_blank');
  };

  useEffect(() => {
    if (!barberLat || !barberLng) return;
    import('leaflet').then(leaflet => {
      const L = leaflet.default;
      delete (L.Icon.Default.prototype as any)._getIconUrl;
      setMapReady(true);
    });
  }, [barberLat, barberLng]);

  useEffect(() => {
    if (!mapReady || !barberLat || !barberLng) return;
    const el = document.getElementById('barber-standalone-map');
    if (!el) return;
    if ((el as any)._leaflet_id) { (el as any)._leaflet_id = null; el.innerHTML = ''; }

    let map: any;
    import('leaflet').then(leaflet => {
      const L = leaflet.default;
      map = L.map('barber-standalone-map', { scrollWheelZoom: false, dragging: false, zoomControl: false, attributionControl: false })
        .setView([barberLat, barberLng], 15);

      L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', { maxZoom: 19 }).addTo(map);

      const icon = L.divIcon({
        className: 'standalone-map-pin',
        html: `<div style="width:28px;height:28px;background:#0a0a0a;border:2px solid ${accent};border-radius:50% 50% 50% 0;transform:rotate(-45deg);box-shadow:0 4px 10px rgba(0,0,0,0.5), 0 0 12px rgba(${accentRgb},0.5);display:flex;align-items:center;justify-content:center;">
          <div style="width:10px;height:10px;background:${accent};border-radius:50%;"></div>
        </div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 28],
      });
      L.marker([barberLat, barberLng], { icon }).addTo(map);

      if (userPos) {
        const userIcon = L.divIcon({
          className: 'standalone-map-user',
          html: `<div style="position:relative;display:flex;align-items:center;justify-content:center;">
            <div style="position:absolute;width:20px;height:20px;background:rgba(59,130,246,0.4);border-radius:50%;"></div>
            <div style="width:12px;height:12px;background:#3b82f6;border:2px solid white;border-radius:50%;box-shadow:0 0 8px rgba(59,130,246,0.8);"></div>
          </div>`,
          iconAnchor: [10, 10],
        });
        L.marker([userPos.lat, userPos.lng], { icon: userIcon }).addTo(map);
        L.polyline([[userPos.lat, userPos.lng], [barberLat, barberLng]], { color: accent, weight: 2, dashArray: '6, 6', opacity: 0.7 }).addTo(map);
        map.fitBounds([[userPos.lat, userPos.lng], [barberLat, barberLng]], { padding: [24, 24] });
      }
    });

    return () => { map?.remove(); };
  }, [mapReady, barberLat, barberLng, accent, accentRgb, userPos]);

  if (isLoading) return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: '#0a0908' }}>
      <div className="w-10 h-10 border-4 border-t-transparent rounded-full animate-spin" style={{ borderColor: `${accent} transparent ${accent} ${accent}` }} />
    </div>
  );

  if (!barber) return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: '#0a0908' }}>
      <div className="text-center">
        <Scissors size={40} className="mx-auto mb-4" style={{ color: accent }} />
        <p className="text-lg font-bold text-zinc-200">Profissional não encontrado</p>
        <GlassButton onClick={() => navigate('/')} size="sm">Voltar</GlassButton>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen relative text-zinc-50 overflow-y-auto font-sans bg-zinc-950">
      {/* ═══ BACKGROUND PREMIUM ═══ */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <img src={getResponsiveBg(previewOverrides.pageBgUrl || barber?.catalogStyle?.split('|')[1] || '/packs/catalog/Fundo/custom_pack_3.jpg')} alt="Background" className="w-full h-full object-cover opacity-[0.4]" />
        <div className="absolute inset-0 bg-gradient-to-b from-zinc-950/60 via-transparent to-zinc-950/95" />
        <div className="absolute inset-0" style={{ background: `radial-gradient(circle at center, rgba(${accentRgb}, 0.08) 0%, transparent 70%)` }} />
      </div>
      {/* ═══ FLOATING BARBER ICONS — CSS only ═══ */}
      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes floatIcon { 0%,100% { transform: translateY(0) rotate(0deg); opacity: 0.18; } 50% { transform: translateY(-12px) rotate(5deg); opacity: 0.32; } }
        .barber-float { position: absolute; pointer-events: none; animation: floatIcon var(--dur, 6s) ease-in-out infinite; animation-delay: var(--del, 0s); filter: drop-shadow(0 0 6px rgba(77,158,255,0.12)); }

      `}} />
      <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
        <span className="barber-float" style={{ top: '8%', left: '5%', fontSize: 28, '--dur': '6s', '--del': '0s' } as any}>✂️</span>
        <span className="barber-float" style={{ top: '15%', right: '8%', fontSize: 32, '--dur': '7s', '--del': '1s' } as any}>💈</span>
        <span className="barber-float" style={{ top: '35%', left: '3%', fontSize: 22, '--dur': '8s', '--del': '2s' } as any}>🪒</span>
        <span className="barber-float" style={{ top: '55%', right: '5%', fontSize: 26, '--dur': '6.5s', '--del': '0.5s' } as any}>💇‍♂️</span>
        <span className="barber-float" style={{ top: '70%', left: '7%', fontSize: 20, '--dur': '7.5s', '--del': '3s' } as any}>🧴</span>
        <span className="barber-float" style={{ top: '45%', right: '3%', fontSize: 18, '--dur': '5.5s', '--del': '1.5s' } as any}>⭐</span>
        <span className="barber-float" style={{ top: '85%', left: '10%', fontSize: 20, '--dur': '9s', '--del': '2.5s' } as any}>💎</span>
        <span className="barber-float" style={{ top: '25%', right: '4%', fontSize: 22, '--dur': '6s', '--del': '4s' } as any}>🔥</span>
      </div>

<div className="relative z-10 flex flex-col min-h-screen">
      
      {/* ═══ SPLASH SCREEN ═══ */}
      <AnimatePresence>
        {showSplash && (
          <motion.div
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.6, ease: "easeInOut" } }}
            className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-zinc-950"
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              className="text-center"
            >
              {barber.logoUrl ? (
                <img src={barber.logoUrl} alt={barber.shopName} className="h-24 mb-4 object-contain mx-auto" />
              ) : (
                <h1 className="text-3xl font-black tracking-[0.2em] text-white mb-4" style={{ fontFamily: 'var(--font-display)' }}>
                  {barber.shopName.toUpperCase()}
                </h1>
              )}
              <div className="w-8 h-8 border-2 border-t-transparent rounded-full animate-spin mx-auto mt-8" style={{ borderColor: `${accent} transparent ${accent} ${accent}` }} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ═══ HEADER BAR ═══ */}
      <div className="sticky top-0 z-40" style={{ background: effectiveBgColor && effectiveBgColor !== 'transparent' ? effectiveBgColor : 'rgba(10,9,8,0.85)', backdropFilter: effectiveBgColor && effectiveBgColor !== 'transparent' ? undefined : 'blur(20px)', WebkitBackdropFilter: effectiveBgColor && effectiveBgColor !== 'transparent' ? undefined : 'blur(20px)', borderBottom: `1px solid ${isLightBg ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.04)'}` }}>
        <div className="flex items-center justify-between px-6 py-4 max-w-6xl mx-auto">
        <button onClick={() => navigate(-1)} title="Voltar" className={`${isLightBg ? 'text-zinc-600 hover:text-zinc-900' : 'text-zinc-400 hover:text-white'} transition-colors`}>
          <ArrowLeft size={22} />
        </button>

        <div className="text-center">
          {barber.logoUrl ? (
            <img src={barber.logoUrl} alt={barber.shopName} className="h-12 max-w-[160px] object-contain" />
          ) : (
            <span className={`text-sm font-black tracking-[0.15em] ${isLightBg ? 'text-zinc-900' : 'text-white'}`} style={{ fontFamily: 'var(--font-display)' }}>
              {barber.shopName.toUpperCase()}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          {/* 1. Carrinho (Sem bolinha) */}
          <button 
            onClick={() => setShowCartDrawer(true)} 
            className="w-9 h-9 flex items-center justify-center hover:bg-white/5 rounded-xl transition-all relative text-zinc-400 hover:text-white border-none"
            title="Carrinho de Compras"
          >
            <ShoppingBag size={17} />
            {cartItemsCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-orange-500 text-[9px] font-black text-white flex items-center justify-center animate-bounce shadow-md">
                {cartItemsCount}
              </span>
            )}
          </button>

          {/* 2. Meus Agendamentos (Sem bolinha - Ícone de Calendário) */}
          <button 
            onClick={() => requireAuth(() => setShowMyAppointments(true))} 
            className="w-9 h-9 flex items-center justify-center hover:bg-white/5 rounded-xl transition-all text-zinc-400 hover:text-white border-none"
            title="Meus Agendamentos"
          >
            <Calendar size={17} />
          </button>

          {/* 3. Notificações (Com bolinha) */}
          {user ? (
            <NotificationsPanel />
          ) : (
            <GlassButton 
              onClick={() => requireAuth(() => {})} 
              size="icon"
              title="Notificações"
            >
              <Bell size={15} className="text-zinc-300" />
            </GlassButton>
          )}

          {/* 4. Meu Perfil (Com bolinha - Abre Modal Local de Perfil) */}
          <GlassButton 
            onClick={() => requireAuth(() => setShowProfileModal(true))} 
            size="icon"
            title="Meu Perfil"
          >
            <User size={15} className="text-zinc-300" />
          </GlassButton>
        </div>
        </div>
      </div>

      {/* ═══ CONTENT WRAPPER — max-width responsivo ═══ */}
      <div className="max-w-6xl mx-auto flex flex-col md:flex-row gap-6 md:gap-10 md:px-8 w-full">

      {/* ═══ LADO ESQUERDO (FIXO NO DESKTOP/TABLET) ═══ */}
      <div className="md:w-[350px] lg:w-[400px] xl:w-[450px] flex-shrink-0 flex flex-col gap-2 md:gap-4 px-4 md:px-0 w-full">
        <div className="md:sticky md:top-28 flex flex-col gap-4 w-full font-sans">
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: EASE }}
            className="rounded-[32px] bg-zinc-950/80 border border-zinc-900 backdrop-blur-2xl shadow-2xl p-4 sm:p-5 flex flex-col gap-4.5 relative overflow-hidden font-sans"
            style={{
              boxShadow: `0 20px 50px -10px rgba(0,0,0,0.8), 0 0 30px rgba(${accentRgb}, 0.06)`,
            }}
          >
            <div className="absolute top-0 left-[20%] right-[20%] h-[1px]" style={{
              background: `linear-gradient(90deg, transparent, rgba(${accentRgb}, 0.25), transparent)`,
            }} />

            {/* Banner */}
            <div className="relative h-44 sm:h-48 rounded-[24px] overflow-hidden border border-zinc-850 shadow-lg group">
              <img
                src={barber.bannerUrl || "/neon_barber_banner.png"}
                alt={barber.shopName}
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/40 to-transparent" />

              {/* Shop Info */}
              <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between z-10">
                <span className="text-[9.5px] font-black uppercase tracking-widest px-3 py-1.5 rounded-xl bg-black/60 backdrop-blur-md border border-white/10 text-white font-sans shadow-md">
                  {barber.barberName}
                </span>
                {barber.isVerified && (
                  <span className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-wider px-3 py-1.5 rounded-xl bg-emerald-500/15 backdrop-blur-md border border-emerald-500/30 text-emerald-400 font-sans shadow-md">
                    <CheckCircle size={10} /> Verificado
                  </span>
                )}
              </div>
            </div>

            {/* Barber Details */}
            <div className="px-1 font-sans space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0 font-sans">
                  <h1 className="text-xl sm:text-2xl font-black text-white leading-tight truncate uppercase tracking-wider font-sans">
                    {barber.shopName}
                  </h1>
                  <div className="flex items-center gap-2 mt-1.5 font-sans">
                    <div className="flex gap-0.5">
                      {Array.from({ length: 5 }).map((_, j) => (
                        <Star key={j} size={13}
                          fill={j < Math.round(barber.averageRating) ? accent : 'transparent'}
                          style={{
                            color: j < Math.round(barber.averageRating) ? accent : '#3f3f46',
                            filter: j < Math.round(barber.averageRating) ? `drop-shadow(0 0 3px rgba(${accentRgb}, 0.4))` : 'none'
                          }}
                        />
                      ))}
                    </div>
                    <span className="text-xs font-black text-white font-sans">{barber.averageRating.toFixed(1)}</span>
                    <span className="text-[10px] font-black text-zinc-500 font-sans">({barber.totalReviews})</span>
                  </div>
                  {(barber.neighborhood || barber.city) && (
                    <button onClick={handleOpenMap} className="flex items-center gap-1.5 mt-2 text-[11px] text-zinc-400 hover:text-white transition-colors font-sans cursor-pointer">
                      <MapPin size={12} style={{ color: accent }} />
                      <span className="truncate font-sans">{[barber.neighborhood, barber.city].filter(Boolean).join(', ')}</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  <GlassButton onClick={handleOpenMap} size="icon" className="hover:text-white transition-colors text-zinc-400" title="Abrir Mapa">
                    <MapPin size={16} style={{ color: accent }} />
                  </GlassButton>
                  <GlassButton onClick={handleWhatsApp} size="icon" className="hover:text-white transition-colors text-zinc-400" title="WhatsApp">
                    <MessageCircle size={16} style={{ color: accent }} />
                  </GlassButton>
                </div>
              </div>

              {barber.description && (
                <p className="text-xs text-zinc-300/90 leading-relaxed italic pl-3.5 border-l-2 border-[#c9a35a]/40 font-sans mt-3">
                  "{barber.description}"
                </p>
              )}

              {barberLat && barberLng && (
                <div
                  onClick={handleOpenMap}
                  className="mt-3.5 rounded-2xl overflow-hidden cursor-pointer border border-zinc-850 relative shadow-inner"
                  style={{ height: 115 }}
                  title="Abrir no Google Maps"
                >
                  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
                  <div id="barber-standalone-map" className="w-full h-full pointer-events-none">
                    {!mapReady && (
                      <div className="w-full h-full flex items-center justify-center bg-zinc-900">
                        <MapPin size={18} className="text-zinc-700 animate-pulse" />
                      </div>
                    )}
                  </div>
                </div>
              )}

              {barberLat && barberLng && (
                <div className="mt-2.5 flex items-center gap-2 font-sans">
                  <button
                    onClick={(e) => { e.stopPropagation(); handleUseMyLocation(); }}
                    disabled={locatingUser}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-[9.5px] font-black uppercase tracking-wider bg-zinc-900/80 border border-zinc-800 text-zinc-300 hover:text-white transition-colors disabled:opacity-50 font-sans cursor-pointer shadow-sm"
                  >
                    {locatingUser ? <Loader2 size={11} className="animate-spin" /> : <Crosshair size={11} />}
                    {distanceKm != null ? `${distanceKm.toFixed(1)} km daqui` : 'Minha localização'}
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); handleOpenWaze(); }}
                    title="Abrir no Waze"
                    className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-[9.5px] font-black uppercase tracking-wider bg-zinc-900/80 border border-zinc-800 text-zinc-300 hover:text-white transition-colors font-sans cursor-pointer shadow-sm"
                  >
                    <Navigation size={11} /> Waze
                  </button>
                </div>
              )}

              {/* Booking Trigger (Desktop and Mobile fallback) */}
              <div className="mt-5 pt-4 border-t border-zinc-900 space-y-3 font-sans relative overflow-hidden">
                {/* Glow halo light under main CTA */}
                <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-48 h-16 rounded-full pointer-events-none filter blur-[30px]"
                  style={{ background: `radial-gradient(circle, rgba(${accentRgb}, 0.3) 0%, transparent 70%)` }} />

                <motion.button
                  whileHover={{ scale: 1.025, boxShadow: `0 15px 35px rgba(${accentRgb}, 0.5)` }}
                  whileTap={{ scale: 0.975 }}
                  onClick={() => requireAuth(() => setShowBooking(true))}
                  className="w-full py-4 rounded-2xl text-xs font-black uppercase tracking-widest text-black transition-all cursor-pointer shadow-2xl font-sans relative z-10 flex items-center justify-center gap-2 border-none"
                  style={{
                    background: `linear-gradient(135deg, ${accent}, ${accent}ee)`,
                    boxShadow: `0 10px 30px -5px rgba(${accentRgb}, 0.45)`,
                  }}
                >
                  <Calendar size={15} className="text-black" />
                  <span>Agendar Horário</span>
                </motion.button>

                {myApplicableCoupons.length > 0 ? (
                  <div>
                    <CouponTicket uc={myApplicableCoupons[0]} compact />
                  </div>
                ) : (
                  <motion.div
                    whileHover={{ scale: 1.015 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={handleGenerateCoupon}
                    className="rounded-2xl relative overflow-hidden cursor-pointer flex items-center gap-3.5 px-4.5 py-3.5 group shadow-xl font-sans"
                    style={{
                      background: 'linear-gradient(135deg, #ff5500 0%, #ff2200 100%)',
                      boxShadow: '0 10px 25px -5px rgba(255, 69, 0, 0.4)'
                    }}
                  >
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/25 to-transparent -translate-x-[200%] group-hover:translate-x-[200%] transition-transform duration-[1.5s]" />
                    {generateMutation.isPending ? (
                      <Loader2 size={20} className="animate-spin text-white flex-shrink-0" />
                    ) : (
                      <Gift size={20} className="text-white flex-shrink-0" />
                    )}
                    <div className="min-w-0 font-sans">
                      <p className="text-xs font-black text-white uppercase tracking-wider font-sans">
                        {generateMutation.isPending ? 'Sorteando...' : 'Gerar Cupom Surpresa'}
                      </p>
                      <p className="text-[10px] text-white/80 font-medium font-sans">Toque para revelar seu desconto</p>
                    </div>
                  </motion.div>
                )}

                {barber?.fidelixUrl && (
                  <div className="mt-2.5">
                    <FidelixCard fidelixUrl={barber.fidelixUrl} accent={accent} />
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* ═══ LADO DIREITO (CONTEÚDO) ═══ */}
      <div className="flex-1 min-w-0 w-full flex flex-col gap-4 pb-28 md:pb-12">
        <div className="flex bg-zinc-950/80 p-1 rounded-2xl border border-zinc-900 backdrop-blur-2xl shadow-xl">
          {(
            [
              { key: 'services', label: 'Salão' },
              { key: 'loja', label: 'Produtos' },
              { key: 'portfolio', label: 'Galeria' },
              { key: 'reviews', label: 'Avaliações' },
              { key: 'cupons', label: 'Cupons' },
            ] as const
          ).map((tab) => {
            const isActive = activeSection === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveSection(tab.key)}
                className={`relative flex-1 px-4 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer z-10 border-none bg-transparent ${isActive ? '' : 'text-zinc-500 hover:text-zinc-300'}`}
                style={{
                  fontFamily: 'var(--font-display), Outfit, sans-serif',
                  color: isActive ? accent : undefined
                }}
              >
                {isActive && (
                  <motion.div
                    layoutId="standaloneSectionTab"
                    className="absolute inset-0 rounded-xl -z-10"
                    style={{
                      backgroundColor: `rgba(${accentRgb}, 0.1)`,
                      border: `1px solid rgba(${accentRgb}, 0.25)`,
                      boxShadow: `0 4px 15px rgba(${accentRgb}, 0.1)`
                    }}
                    transition={{ type: 'spring', damping: 22, stiffness: 220 }}
                  />
                )}
                {tab.label}
              </button>
            );
          })}
        </div>

      {/* ═══ SECTION CONTENT ═══ */}
      <div className="pb-12 relative">
        <AnimatePresence mode="wait">
          {/* ═══ NOVO MODAL DE AGENDAMENTO ═══ */}
          <BookingFlowModal
            isOpen={showBooking}
            onClose={() => setShowBooking(false)}
            barberInfo={barber}
            initialServiceId={selectedService?.id}
            themeAccent={accent}
            themeAccentRgb={accentRgb}
            onViewAppointments={() => setShowMyAppointments(true)}
          />

          <AuthPopup
            isOpen={showAuthPopup}
            onClose={() => { setShowAuthPopup(false); setPendingAuthAction(null); }}
            onSuccess={() => { setShowAuthPopup(false); pendingAuthAction?.(); setPendingAuthAction(null); }}
          />

          <MyAppointmentsPanel isOpen={showMyAppointments} onClose={() => setShowMyAppointments(false)} />

          {/* 1. TELA DE SERVIÇOS (SALÃO) - SINGLE COLUMN CHUNKY CARDS */}
          {activeSection === 'services' && (
            <motion.div
              key="services"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="mt-4"
            >
              
              <div className="flex overflow-x-auto gap-2 px-4 mb-6 scrollbar-none" style={{ scrollbarWidth: 'none' }}>
                {categories.map((c: any) => {
                  const isActive = selectedCategory === c;
                  return (
                    <button
                      key={c}
                      onClick={() => setSelectedCategory(c)}
                      className={`relative px-5 py-2.5 rounded-full text-[10px] font-black uppercase tracking-wider whitespace-nowrap transition-all z-10 border-none bg-transparent cursor-pointer font-sans ${isActive ? 'text-black font-black' : 'bg-zinc-950/60 text-zinc-400 hover:text-white border border-zinc-900 backdrop-blur-md'}`}
                    >
                      {isActive && (
                        <motion.div
                          layoutId="categoryFilterTab"
                          className="absolute inset-0 rounded-full -z-10 shadow-lg"
                          style={{
                            background: `linear-gradient(135deg, ${accent}, ${accent}dd)`,
                            boxShadow: `0 4px 15px rgba(${accentRgb}, 0.3)`
                          }}
                          transition={{ type: 'spring', damping: 22, stiffness: 240 }}
                        />
                      )}
                      {c}
                    </button>
                  );
                })}
              </div>

              {/* Grid Layout Cards (Mais gordinhos na largura, mantendo a altura) */}
              <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-3 gap-4 xl:gap-5 px-4 pb-6">
                {filteredServices.map((s: any, idx: number) => {
                  const serviceImage = s.imageUrl || '/neon_barber_banner.png';
                  const lowerName = (s.name || '').toLowerCase();
                  const offer = upsellByServiceId.get(s.id);

                  return (
                    <motion.div
                      key={s.id}
                      initial={{ opacity: 0, y: 15 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3, delay: idx * 0.04 }}
                      whileHover={{ y: -3, scale: 1.015 }}
                      className="w-full rounded-[26px] bg-zinc-950/70 border border-zinc-900 p-4 sm:p-4.5 flex flex-col justify-between relative overflow-hidden group shadow-xl backdrop-blur-xl transition-all duration-300 hover:border-zinc-800 font-sans"
                      style={{
                        boxShadow: `0 12px 32px -10px rgba(0,0,0,0.65), 0 0 20px rgba(${accentRgb}, 0.04)`,
                      }}
                    >
                      <div className="absolute top-0 left-[20%] right-[20%] h-[1px]" style={{
                        background: `linear-gradient(90deg, transparent, rgba(${accentRgb}, 0.2), transparent)`,
                      }} />

                      {/* Image aspect-square */}
                      <div className="w-full aspect-square rounded-[20px] overflow-hidden mb-3 relative bg-zinc-900 border border-zinc-850">
                        <img
                          src={serviceImage}
                          alt={s.name}
                          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-108"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
                      </div>

                      {/* Left-aligned Info */}
                      <div className="w-full px-1 flex-1 flex flex-col justify-between font-sans">
                        <div>
                          {/* Category Tag */}
                          <div className="flex items-center gap-1.5 mb-2 flex-wrap">
                            <div className="inline-flex items-center gap-1.5 text-[8.5px] text-zinc-400 font-black uppercase tracking-widest px-2.5 py-1 rounded-full bg-zinc-900/80 border border-zinc-850">
                              <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ backgroundColor: accent }} />
                              {s.category || (lowerName.includes('corte') ? 'Corte' : lowerName.includes('barba') ? 'Barba' : lowerName.includes('sobrancelha') ? 'Sobrancelha' : 'Serviço')}
                            </div>
                            {offer && (
                              <div className="inline-flex items-center gap-1 text-[8.5px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full"
                                style={{ background: `rgba(${accentRgb}, 0.15)`, color: accent, border: `1px solid rgba(${accentRgb}, 0.4)` }}>
                                <TagIcon size={9} /> -{offer.discountPercent}%
                              </div>
                            )}
                          </div>

                          <h4 className="font-black text-xs sm:text-sm text-white line-clamp-2 leading-snug group-hover:text-white transition-colors uppercase tracking-wider font-sans">
                            {s.name}
                          </h4>
                        </div>

                        <div className="flex items-center justify-between w-full mt-3 pt-2.5 border-t border-zinc-900">
                          <span className="text-[9px] text-zinc-500 font-black uppercase tracking-wider font-sans">{s.durationMinutes} min</span>
                          {offer ? (
                            <span className="text-right">
                              <span className="block text-[10px] text-zinc-500 line-through leading-none">R$ {offer.originalPrice.toFixed(0)}</span>
                              <span className="text-sm sm:text-base font-black font-sans tracking-wider" style={{ color: accent }}>
                                R$ {offer.finalPrice.toFixed(0)}
                              </span>
                            </span>
                          ) : (
                            <span className="text-sm sm:text-base font-black font-sans tracking-wider" style={{ color: accent }}>
                              R$ {s.price.toFixed(0)}
                            </span>
                          )}
                        </div>
                      </div>

                      <GlassButton
                        onClick={() => requireAuth(() => {
                          setSelectedService(s);
                          setShowBooking(true);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        })}
                        size="sm"
                        className="w-full mt-3.5 btn-magnetic"
                        style={selectedService?.id === s.id ? {
                          '--btn-glow': `linear-gradient(135deg, ${accent} 0%, transparent 100%)`
                        } as any : { background: 'rgba(255,255,255,0.03)' }}
                        contentClassName="flex items-center justify-center font-black uppercase text-[9px] tracking-wider w-full py-2 font-sans"
                      >
                        Agendar Horário
                      </GlassButton>
                    </motion.div>
                  );
                })}
              </div>

              {/* ═══ BANNER DO PROGRAMA DE FIDELIDADE (planos de mensalidade próprios, separado do Fidelix) ═══ */}
              {loyaltyPlans && loyaltyPlans.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="mx-4 mt-4 p-5 sm:p-6 rounded-[32px] border relative overflow-hidden shadow-2xl flex flex-col sm:flex-row items-center justify-between gap-5"
                style={{
                  background: 'linear-gradient(135deg, rgba(22, 22, 26, 0.95) 0%, rgba(10, 10, 12, 0.98) 100%)',
                  borderColor: `rgba(${accentRgb}, 0.25)`,
                  boxShadow: `0 20px 40px -10px rgba(0,0,0,0.8), 0 0 30px rgba(${accentRgb}, 0.08)`
                }}
              >
                {/* Ambient glow inside banner */}
                <div className="absolute top-0 right-0 w-48 h-48 rounded-full pointer-events-none filter blur-[50px]"
                  style={{ background: `radial-gradient(circle, rgba(${accentRgb}, 0.15) 0%, transparent 70%)` }} />

                <div className="flex items-center gap-4 relative z-10">
                  <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-lg"
                    style={{ background: `rgba(${accentRgb}, 0.15)`, border: `1px solid ${accent}` }}>
                    <Sparkles size={24} style={{ color: accent }} />
                  </div>
                  <div>
                    <span className="text-[9px] font-black uppercase tracking-[0.25em] font-sans" style={{ color: accent }}>Programa de Fidelidade</span>
                    <h4 className="text-sm sm:text-base font-black text-white uppercase tracking-wider mt-0.5 font-sans">
                      Assine e Economize Todo Mês
                    </h4>
                    <p className="text-[11px] text-zinc-400 mt-1 font-sans leading-relaxed">
                      Planos de mensalidade com cortes inclusos — de ilimitado a alguns por mês. Pagamento combinado direto com o barbeiro.
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => requireAuth(() => setShowLoyaltyModal(true))}
                  className="w-full sm:w-auto px-6 py-3.5 rounded-2xl text-[10px] font-black uppercase tracking-widest text-black flex-shrink-0 cursor-pointer shadow-lg hover:scale-[1.03] active:scale-[0.97] transition-all font-sans"
                  style={{ background: `linear-gradient(135deg, ${accent}, ${accent}dd)` }}
                >
                  {myLoyaltySubForThisBarber ? 'Ver Minha Assinatura' : 'Ver Planos'}
                </button>
              </motion.div>
              )}
            </motion.div>
          )}

          {/* 2. TELA DE PRODUTOS (LOJA DE LUXO - TOTALMENTE OPERACIONAL) */}
          {activeSection === 'loja' && (
            <motion.div
              key="loja"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="mt-4 px-4 space-y-4"
            >
              {(allProducts as any[])?.length > 0 ? (
                <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-3 gap-4 xl:gap-5 pb-6">
                  {(allProducts as any[]).map((p: any, idx: number) => {
                    // Mapeamento inteligente de imagens realistas com fallback infalível
                    const lowerName = (p.name || '').toLowerCase();
                    let prodImage = '/product_pomada.png';

                    if (lowerName.includes('shampoo')) prodImage = '/product_shampoo.png';
                    else if (lowerName.includes('óleo') || lowerName.includes('oleo') || lowerName.includes('oil')) prodImage = '/product_oleo_barba.png';
                    else if (lowerName.includes('balm') || lowerName.includes('pós') || lowerName.includes('pos')) prodImage = 'https://images.unsplash.com/photo-1626285861696-9f0bf5a49c6d?auto=format&fit=crop&q=80&w=400';
                    else if (lowerName.includes('cera') || lowerName.includes('wax')) prodImage = 'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?auto=format&fit=crop&q=80&w=400';
                    else if (p.imageUrl && p.imageUrl.startsWith('http')) prodImage = p.imageUrl;

                    return (
                      <motion.div
                        key={p.id}
                        initial={{ opacity: 0, y: 15 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3, delay: idx * 0.04 }}
                        whileHover={{ y: -3, scale: 1.015 }}
                        className="rounded-[26px] bg-zinc-950/70 backdrop-blur-xl border border-zinc-900 p-4 sm:p-4.5 flex flex-col justify-between group relative overflow-hidden transition-all duration-300 hover:border-zinc-800 shadow-xl font-sans"
                        style={{
                          boxShadow: `0 12px 32px -10px rgba(0,0,0,0.65), 0 0 20px rgba(${accentRgb}, 0.04)`,
                        }}
                      >
                        <div className="absolute top-0 left-[20%] right-[20%] h-[1px]" style={{
                          background: `linear-gradient(90deg, transparent, rgba(${accentRgb}, 0.25), transparent)`,
                        }} />
                        
                        {/* Featured Tag */}
                        {p.isFeatured && (
                          <div className="absolute top-0 right-0 z-10 text-[7.5px] font-black uppercase tracking-wider px-3 py-1 rounded-bl-xl shadow-lg font-sans"
                            style={{ background: `linear-gradient(135deg, ${accent}, ${accent}dd)`, color: '#080808' }}>
                            Destaque
                          </div>
                        )}

                        <div className="cursor-pointer flex-1 flex flex-col justify-between" onClick={() => setSelectedProductDetails({ ...p, _imageUrl: prodImage })}>
                          {/* Product Image Wrapper */}
                          <div className="w-full aspect-[4/3] rounded-[20px] bg-zinc-900 border border-zinc-850 flex items-center justify-center overflow-hidden mb-3.5 relative shadow-inner">
                            <img
                              src={prodImage}
                              alt={p.name}
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = '/product_pomada.png';
                              }}
                              className="w-full h-full object-cover z-10 transition-transform duration-700 group-hover:scale-108"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent z-20" />
                          </div>

                          <div className="px-1 font-sans">
                            <span className="text-[8.5px] uppercase tracking-widest font-black block font-sans text-zinc-500 mb-1">
                              {p.category || 'Cuidados'}
                            </span>
                            <h4 className="font-black text-xs sm:text-sm text-white line-clamp-1 group-hover:text-white transition-colors uppercase tracking-wider font-sans">
                              {p.name}
                            </h4>
                            {p.description && <p className="text-[11px] text-zinc-400 mt-1 line-clamp-2 leading-relaxed font-sans">{p.description}</p>}
                          </div>
                        </div>

                        <div className="mt-3.5 px-1 font-sans">
                          <div className="flex items-center justify-between pb-3 border-t border-zinc-900 pt-2.5">
                            <span className="text-sm sm:text-base font-black font-sans tracking-wider" style={{ color: accent }}>
                              R$ {Number(p.price).toFixed(2)}
                            </span>
                            {p.stock > 0 ? (
                              <span className="text-[8.5px] text-emerald-400 font-black bg-emerald-500/10 px-2.5 py-0.5 rounded-full uppercase tracking-wider border border-emerald-500/20">
                                Estoque
                              </span>
                            ) : (
                              <span className="text-[8.5px] text-rose-400 font-black bg-rose-500/10 px-2.5 py-0.5 rounded-full uppercase tracking-wider border border-rose-500/20">
                                Esgotado
                              </span>
                            )}
                          </div>

                          {/* Add to Cart button */}
                          <GlassButton
                            onClick={() => addToCart({ ...p, _imageUrl: prodImage })}
                            disabled={p.stock <= 0}
                            size="sm"
                            className="w-full btn-magnetic"
                            style={p.stock > 0 ? {
                              '--btn-glow': `linear-gradient(135deg, ${accent} 0%, transparent 100%)`
                            } as any : { background: 'rgba(255,255,255,0.03)' }}
                            contentClassName="flex items-center justify-center gap-1.5 font-black uppercase text-[9px] tracking-wider w-full py-2 font-sans"
                          >
                            <ShoppingBag size={13} />
                            {p.stock > 0 ? 'Comprar' : 'Esgotado'}
                          </GlassButton>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-16">
                  <ShoppingBag size={32} className="mx-auto mb-3 text-zinc-700" />
                  <p className="text-sm font-bold text-zinc-400">Nenhum produto cadastrado.</p>
                </div>
              )}
            </motion.div>
          )}

          {/* 3. TELA DE GALERIA / PORTFÓLIO DE TRABALHOS E AMBIENTE */}
          {activeSection === 'portfolio' && (
            <motion.div
              key="portfolio"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="mt-4 px-4 font-sans"
            >
              {/* Gallery Header Banner */}
              <div
                className="rounded-[28px] bg-zinc-950/70 border border-zinc-900 p-5 sm:p-6 backdrop-blur-xl shadow-2xl relative overflow-hidden mb-5 font-sans flex items-center justify-between gap-4"
                style={{
                  boxShadow: `0 15px 35px -10px rgba(0,0,0,0.7), 0 0 25px rgba(${accentRgb}, 0.04)`,
                }}
              >
                <div className="absolute top-0 left-[20%] right-[20%] h-[1px]" style={{
                  background: `linear-gradient(90deg, transparent, rgba(${accentRgb}, 0.25), transparent)`,
                }} />

                <div>
                  <span className="text-[9px] font-black uppercase tracking-[0.25em] font-sans" style={{ color: accent }}>Galeria de Fotos</span>
                  <h3 className="text-sm sm:text-base font-black text-white uppercase tracking-wider mt-0.5 font-sans">
                    Nossos Trabalhos & Ambiente
                  </h3>
                  <p className="text-[11px] text-zinc-400 mt-1 font-sans leading-relaxed">
                    Toque em qualquer imagem para abrir em tela cheia alta resolução.
                  </p>
                </div>

                <div className="w-12 h-12 rounded-2xl flex items-center justify-center bg-zinc-900 border border-zinc-850 flex-shrink-0 shadow-lg">
                  <Sparkles size={22} style={{ color: accent }} />
                </div>
              </div>

              {/* Photos List or Default Showcase */}
              {(() => {
                const defaultPhotos = [
                  { id: 'def1', url: barber.bannerUrl || '/barbershop_interior_1783792117035.png', description: 'Ambiente do Salão' },
                  { id: 'def2', url: '/pack_human_corte_1783895868514.png', description: 'Degradê Navalhado' },
                  { id: 'def3', url: '/pack_human_barba_1783895976497.png', description: 'Alinhamento de Barba' },
                  { id: 'def4', url: '/pack_human_combo_1783896076885.png', description: 'Combo Corte + Barba' },
                  { id: 'def5', url: '/minimalist_corte_1783914861966.png', description: 'Corte Social Moderno' },
                  { id: 'def6', url: '/pack_human_sobrancelha_1783896016199.png', description: 'Design de Sobrancelha' },
                ];

                const displayPhotos = (barber.photos && barber.photos.length > 0) ? barber.photos : defaultPhotos;

                return (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 sm:gap-4 pb-6 font-sans">
                    {displayPhotos.map((photo: any, i: number) => (
                      <motion.div
                        key={photo.id || i}
                        initial={{ opacity: 0, y: 15 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3, delay: i * 0.04 }}
                        whileHover={{ y: -4, scale: 1.02 }}
                        className="relative cursor-pointer overflow-hidden rounded-[24px] bg-zinc-950/70 border border-zinc-900 aspect-square group shadow-xl backdrop-blur-xl transition-all duration-300 hover:border-zinc-800 font-sans"
                        onClick={() => setLightboxIndex(i)}
                      >
                        <div className="absolute top-0 left-[20%] right-[20%] h-[1px] z-10" style={{
                          background: `linear-gradient(90deg, transparent, rgba(${accentRgb}, 0.25), transparent)`,
                        }} />

                        <img
                          src={photo.url}
                          alt={photo.description || 'Trabalho do salão'}
                          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                        />

                        {/* Hover Dark Vignette & Caption */}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-between p-3.5 z-20 font-sans">
                          <div className="flex justify-end">
                            <span className="w-8 h-8 rounded-full bg-black/60 backdrop-blur-md border border-white/20 flex items-center justify-center text-white shadow-lg">
                              <Sparkles size={14} style={{ color: accent }} />
                            </span>
                          </div>

                          <div>
                            <span className="text-[8px] font-black uppercase tracking-widest text-[#c9a35a] block font-sans">
                              {photo.description ? 'Especialidade' : 'Galeria'}
                            </span>
                            <p className="text-xs font-black text-white uppercase tracking-wider font-sans mt-0.5 truncate">
                              {photo.description || barber.shopName}
                            </p>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                );
              })()}
            </motion.div>
          )}

          {/* 4. TELA DE AVALIAÇÕES */}
          {activeSection === 'reviews' && (
            <motion.div
              key="reviews"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="mt-4 px-4 font-sans"
            >
              {/* Rating Summary Banner */}
              <div
                className="rounded-[28px] bg-zinc-950/70 border border-zinc-900 p-5 sm:p-6 backdrop-blur-xl shadow-2xl relative overflow-hidden mb-4 font-sans flex flex-col sm:flex-row items-center justify-between gap-5"
                style={{
                  boxShadow: `0 15px 35px -10px rgba(0,0,0,0.7), 0 0 25px rgba(${accentRgb}, 0.04)`,
                }}
              >
                <div className="absolute top-0 left-[20%] right-[20%] h-[1px]" style={{
                  background: `linear-gradient(90deg, transparent, rgba(${accentRgb}, 0.25), transparent)`,
                }} />

                {/* Score & Stars Left */}
                <div className="flex items-center gap-4.5 w-full sm:w-auto">
                  <div className="text-4xl sm:text-5xl font-black text-white font-sans tracking-tight">
                    {barber.averageRating.toFixed(1)}
                  </div>
                  <div>
                    <div className="flex gap-1 mb-1.5">
                      {Array.from({ length: 5 }).map((_, j) => (
                        <Star
                          key={j}
                          size={16}
                          fill={j < Math.round(barber.averageRating) ? accent : 'transparent'}
                          style={{
                            color: j < Math.round(barber.averageRating) ? accent : '#3f3f46',
                            filter: j < Math.round(barber.averageRating) ? `drop-shadow(0 0 4px rgba(${accentRgb}, 0.4))` : 'none'
                          }}
                        />
                      ))}
                    </div>
                    <span className="text-[10px] text-zinc-400 uppercase font-black tracking-widest bg-white/[0.03] px-2.5 py-1 rounded-full border border-white/[0.05] font-sans">
                      {barber.totalReviews} avaliaç{barber.totalReviews === 1 ? 'ão' : 'ões'}
                    </span>
                  </div>
                </div>

                {/* Visual Distribution Bars Right */}
                <div className="w-full sm:w-48 space-y-1.5 pt-2 sm:pt-0 border-t sm:border-t-0 border-zinc-900">
                  {[5, 4, 3, 2, 1].map((stars) => {
                    const count = stars === Math.round(barber.averageRating) ? barber.totalReviews : 0;
                    const pct = barber.totalReviews > 0 ? (count / barber.totalReviews) * 100 : 0;
                    return (
                      <div key={stars} className="flex items-center gap-2 text-[9px] text-zinc-400 font-sans">
                        <span className="w-3 text-right font-black">{stars}★</span>
                        <div className="flex-1 h-1.5 rounded-full bg-zinc-900 overflow-hidden border border-zinc-850">
                          <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, backgroundColor: accent }} />
                        </div>
                        <span className="w-4 text-right text-zinc-500 font-bold">{count}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Google Reviews Action Button */}
              <button
                onClick={() => {
                  const query = encodeURIComponent([barber.shopName, barber.address, barber.neighborhood, barber.city, barber.state].filter(Boolean).join(', '));
                  window.open(`https://www.google.com/maps/search/?api=1&query=${query}`, '_blank');
                }}
                className="w-full mb-5 flex items-center justify-center gap-2.5 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest bg-zinc-950/60 border border-zinc-850 text-zinc-200 hover:text-white hover:border-zinc-750 hover:bg-zinc-900 transition-all duration-300 font-sans shadow-lg group cursor-pointer"
              >
                <Star size={13} className="text-amber-400 fill-amber-400 group-hover:scale-110 transition-transform" />
                <span>Avaliar Também no Google Maps</span>
              </button>

              {reviewableAppointment && (
                <div className="mb-5 rounded-[26px] bg-zinc-950/70 border border-zinc-900 p-5 backdrop-blur-xl shadow-xl font-sans">
                  <p className="text-xs font-black text-white uppercase tracking-wider mb-3">Como foi seu atendimento?</p>
                  <div className="flex gap-2 mb-3">
                    {Array.from({ length: 5 }).map((_, j) => (
                      <button key={j} onClick={() => setNewReviewRating(j + 1)} className="cursor-pointer transition-transform hover:scale-110">
                        <Star size={24}
                          fill={j < newReviewRating ? accent : 'transparent'}
                          style={{ color: j < newReviewRating ? accent : '#3f3f46' }}
                        />
                      </button>
                    ))}
                  </div>
                  <textarea
                    value={newReviewComment}
                    onChange={e => setNewReviewComment(e.target.value)}
                    placeholder="Conte como foi sua experiência no salão..."
                    rows={3}
                    className="w-full bg-zinc-900/60 border border-zinc-850 rounded-2xl px-3.5 py-2.5 text-xs text-white placeholder:text-zinc-600 outline-none resize-none mb-3 font-sans focus:border-zinc-700 transition-colors"
                  />
                  <button
                    onClick={() => createReviewMutation.mutate()}
                    disabled={newReviewRating === 0 || createReviewMutation.isPending}
                    className="w-full py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all disabled:opacity-40 font-sans cursor-pointer shadow-lg"
                    style={{ background: `linear-gradient(135deg, ${accent}, ${accent}dd)`, color: '#080808' }}
                  >
                    {createReviewMutation.isPending ? 'Enviando...' : 'Enviar Avaliação VIP'}
                  </button>
                </div>
              )}

              {reviews?.length > 0 ? (
                <div className="space-y-3.5">
                  {reviews.map((r: any, idx: number) => (
                    <motion.div
                      key={r.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3, delay: idx * 0.04 }}
                      whileHover={{ y: -2 }}
                      className="p-4.5 sm:p-5 rounded-[26px] bg-zinc-950/70 border border-zinc-900 backdrop-blur-xl shadow-xl transition-all duration-300 hover:border-zinc-800 font-sans"
                    >
                      <div className="flex items-center gap-3.5 mb-2">
                        <div className="w-10 h-10 rounded-full flex items-center justify-center text-xs font-black flex-shrink-0 border border-[#c9a35a]/30 shadow-inner"
                          style={{ background: `rgba(${accentRgb}, 0.12)`, color: accent }}>
                          {(r.clientName || '?').charAt(0).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0 font-sans">
                          <p className="text-xs font-black text-white uppercase tracking-wider truncate">{r.clientName || 'Cliente VIP'}</p>
                          <div className="flex gap-1 mt-0.5">
                            {Array.from({ length: 5 }).map((_, j) => (
                              <Star key={j} size={11}
                                fill={j < r.rating ? accent : 'transparent'}
                                style={{
                                  color: j < r.rating ? accent : '#3f3f46',
                                  filter: j < r.rating ? `drop-shadow(0 0 3px rgba(${accentRgb}, 0.4))` : 'none'
                                }}
                              />
                            ))}
                          </div>
                        </div>
                        <span className="text-[10px] text-zinc-500 font-black flex-shrink-0 uppercase tracking-widest bg-white/[0.03] px-2.5 py-1 rounded-full border border-white/[0.05]">
                          {format(new Date(r.createdAt), "dd/MM/yy", { locale: ptBR })}
                        </span>
                      </div>
                      {r.comment && (
                        <p className="text-xs text-zinc-300 leading-relaxed italic pl-3 border-l-2 mt-3 pt-2 border-zinc-850" style={{ borderLeftColor: accent }}>
                          "{r.comment}"
                        </p>
                      )}
                    </motion.div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-16">
                  <Star size={30} className="mx-auto mb-3 text-zinc-700" />
                  <p className="text-sm font-black uppercase tracking-wider text-zinc-400 font-sans">Ainda sem avaliações</p>
                  <p className="text-xs text-zinc-600 mt-1 font-sans">Seja o primeiro a avaliar este salão!</p>
                </div>
              )}
            </motion.div>
          )}

          {/* 5. TELA DE CUPONS */}
          {activeSection === 'cupons' && (
            <motion.div
              key="cupons"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="mt-4 px-4 font-sans"
            >
              {barberCoupons.length > 0 ? (
                <div className="space-y-4">
                  {barberCoupons.map((c, idx: number) => {
                    const redeemed = redeemedCouponIds.has(c.id);
                    const discountLabel = c.discountType === 0 ? `${c.discountValue.toFixed(0)}% OFF`
                      : c.discountType === 2 ? 'Serviço grátis'
                      : `R$ ${c.discountValue.toFixed(2)} OFF`;
                    
                    const valuePart = c.discountType === 2 ? 'Grátis' : discountLabel.split(' ')[0];
                    const typePart = c.discountType === 2 ? 'Serviço' : (discountLabel.split(' ')[1] || 'OFF');
                    const myCoupon = (myCoupons || []).find((uc: UserCouponItem) => uc.couponId === c.id);
                    const couponCode = myCoupon?.uniqueCode || '···';

                    const handleCopyCode = (code: string) => {
                      navigator.clipboard.writeText(code);
                      toast.success(`Código ${code} copiado para a área de transferência!`);
                    };

                    return (
                      <motion.div
                        key={c.id}
                        initial={{ opacity: 0, y: 15 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3, delay: idx * 0.05 }}
                        whileHover={{ y: -2 }}
                        className="relative rounded-[28px] border flex items-stretch overflow-hidden min-h-[145px] transition-all duration-300 shadow-2xl bg-zinc-950/80 backdrop-blur-xl border-zinc-900 hover:border-zinc-800 font-sans" 
                        style={{
                          boxShadow: `0 15px 35px -10px rgba(0,0,0,0.7), 0 0 25px rgba(${accentRgb}, 0.04)`,
                        }}
                      >
                        <div className="absolute top-0 left-[20%] right-[20%] h-[1px]" style={{
                          background: `linear-gradient(90deg, transparent, rgba(${accentRgb}, 0.25), transparent)`,
                        }} />

                        {/* Cutout Notches with glowing border matching theme */}
                        <div className="absolute -left-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-[#080808] z-10 border-r-2" style={{ borderColor: accent }} />
                        <div className="absolute -right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-[#080808] z-10 border-l-2" style={{ borderColor: accent }} />
                        <div className="absolute -top-2.5 right-[28%] w-5 h-5 rounded-full bg-[#080808] z-10 border-b-2" style={{ borderColor: accent }} />
                        <div className="absolute -bottom-2.5 right-[28%] w-5 h-5 rounded-full bg-[#080808] z-10 border-t-2" style={{ borderColor: accent }} />

                        {/* Left Side (72% stub) */}
                        <div className="w-[72%] p-5 flex flex-col justify-between min-w-0 z-20 font-sans">
                          <div>
                            <span className="text-[8.5px] font-black uppercase tracking-widest text-zinc-500 font-sans">Clube de Vantagens</span>
                            <h4 className="text-sm sm:text-base font-black uppercase tracking-wider mt-1 truncate font-sans" style={{ color: accent }}>{c.title}</h4>
                            <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed line-clamp-2 font-sans">{c.description || 'Válido para agendamentos online'}</p>
                          </div>
                          <div className="text-[8.5px] font-black text-zinc-500 uppercase tracking-widest mt-3 font-sans flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ backgroundColor: accent }} />
                            Válido para hoje
                          </div>
                        </div>

                        {/* Dashed Separator */}
                        <div className="absolute top-0 bottom-0 right-[28%] border-l-2 border-dashed border-zinc-850 pointer-events-none" />

                        {/* Absolute Centered Discount Badge */}
                        <div className="absolute right-[28%] top-1/2 -translate-y-1/2 translate-x-1/2 w-14 h-14 rounded-full flex flex-col items-center justify-center border-2 z-30 font-sans shadow-xl" 
                          style={{ 
                            background: '#09090b', 
                            borderColor: accent,
                            boxShadow: `0 0 15px rgba(${accentRgb}, 0.25)`
                          }}
                        >
                          <span className="text-[11px] font-black text-white text-center leading-none font-sans">{valuePart}</span>
                          <span className="text-[7px] font-black text-center uppercase tracking-widest leading-none mt-0.5 font-sans" style={{ color: accent }}>
                            {typePart}
                          </span>
                        </div>

                        {/* Right Side (28% claim button & barcode stub) */}
                        <div className="w-[28%] pl-6 pr-4 py-4 flex flex-col justify-between items-center text-center relative z-20 font-sans">
                          <div>
                            <span className="text-[7.5px] font-black uppercase tracking-widest text-zinc-500 font-sans">Flow Code</span>
                            
                            {/* Simulated SVG Barcode matching mockup */}
                            <div className="flex gap-[2px] items-center justify-center my-1.5 h-7 w-12 opacity-80 mx-auto">
                              <div className="w-[2px] h-full bg-white"/>
                              <div className="w-[1px] h-full bg-white"/>
                              <div className="w-[3px] h-full bg-white"/>
                              <div className="w-[1px] h-full bg-white"/>
                              <div className="w-[2px] h-full bg-white"/>
                              <div className="w-[4px] h-full bg-white"/>
                              <div className="w-[1px] h-full bg-white"/>
                              <div className="w-[2px] h-full bg-white"/>
                              <div className="w-[1px] h-full bg-white"/>
                            </div>
                          </div>

                          <div className="w-full">
                            {!user ? (
                              <button
                                onClick={() => requireAuth(() => redeemMutation.mutate(c.id))}
                                className="w-full py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all font-sans cursor-pointer shadow-lg hover:scale-105 active:scale-95"
                                style={{ background: `linear-gradient(135deg, ${accent}, ${accent}dd)`, color: '#080808' }}
                              >
                                Pegar
                              </button>
                            ) : redeemed ? (
                              <button 
                                onClick={() => handleCopyCode(couponCode)}
                                title="Clique para copiar o código"
                                className="w-full py-2 bg-zinc-900 border border-[#c9a35a]/40 hover:border-[#c9a35a] text-white rounded-xl text-[8.5px] font-black tracking-widest uppercase transition-all shadow-[0_0_12px_rgba(201,163,90,0.15)] font-sans cursor-pointer"
                              >
                                {couponCode}
                              </button>
                            ) : (
                              <button
                                onClick={() => redeemMutation.mutate(c.id)}
                                disabled={redeemMutation.isPending}
                                className="w-full py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all disabled:opacity-50 font-sans cursor-pointer shadow-lg hover:scale-105 active:scale-95"
                                style={{ background: `linear-gradient(135deg, ${accent}, ${accent}dd)`, color: '#080808' }}
                              >
                                {redeemMutation.isPending ? 'Pegando...' : 'Pegar'}
                              </button>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-16 font-sans">
                  <Ticket size={30} className="mx-auto mb-3 text-zinc-700" />
                  <p className="text-sm font-black uppercase tracking-wider text-zinc-400 font-sans">Nenhum cupom disponível</p>
                  <p className="text-xs text-zinc-600 mt-1 font-sans">Fique atento às próximas promoções do salão!</p>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ═══ FOOTER ═══ */}
      <footer className="py-8 text-center" style={{ borderTop: '1px solid rgba(255,255,255,0.04)' }}>
        <p className="text-[10px] uppercase tracking-[0.2em] text-zinc-600 font-medium">
          Powered by <img src="/logo-preta-png.png" alt="Flow" className="inline h-4 mx-1 -mt-0.5" style={{ filter: 'brightness(0.8)' }} />
        </p>
        <p className="text-[9px] text-zinc-700 mt-1">© {new Date().getFullYear()} Flow · Todos os direitos reservados</p>
      </footer>

      {/* floating nav removida */}

      
      {/* ═══ CLIENT LOGIN MODAL ═══ */}
      <AnimatePresence>
      </AnimatePresence>


      {/* ═══ PRODUCT DETAIL MODAL/DRAWER ═══ */}
      <AnimatePresence>
        {selectedProductDetails && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedProductDetails(null)}
            className="fixed inset-0 bg-black/90 backdrop-blur-md z-[85] flex items-end sm:items-center justify-center p-4"
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              onClick={e => e.stopPropagation()}
              className="w-full max-w-sm rounded-[32px] border border-zinc-800 p-6 relative overflow-hidden bg-zinc-950"
              style={{
                boxShadow: `0 25px 50px rgba(0,0,0,0.8), 0 0 40px rgba(${accentRgb}, 0.05)`,
              }}
            >
              <button 
                onClick={() => setSelectedProductDetails(null)}
                className="absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white"
              >
                <X size={14} />
              </button>

              {/* Product Image */}
              <div className="aspect-[4/3] rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden mb-5">
                <img src={selectedProductDetails._imageUrl} alt={selectedProductDetails.name} className="w-full h-full object-cover" />
              </div>

              <span className="text-[9px] uppercase tracking-[0.2em] font-extrabold" style={{ color: accent }}>
                {selectedProductDetails.category}
              </span>
              <h3 className="text-lg font-black text-zinc-100 font-display mt-1">{selectedProductDetails.name}</h3>
              
              <div className="flex items-center gap-3 mt-2 pb-3 border-b border-zinc-900">
                <span className="text-xl font-black" style={{ color: accent }}>R$ {Number(selectedProductDetails.price).toFixed(2)}</span>
                {selectedProductDetails.stock > 0 ? (
                  <span className="text-[9px] text-emerald-400 font-bold bg-emerald-500/10 px-2.5 py-0.5 rounded-full">
                    {selectedProductDetails.stock} em estoque
                  </span>
                ) : (
                  <span className="text-[9px] text-rose-400 font-bold bg-rose-500/10 px-2.5 py-0.5 rounded-full">Fora de estoque</span>
                )}
              </div>

              {/* Long Description and info */}
              <div className="my-4 space-y-3.5">
                <div>
                  <h5 className="text-[9px] uppercase tracking-wider text-zinc-500 font-extrabold">Descrição do Produto</h5>
                  <p className="text-xs text-zinc-400 leading-relaxed mt-1 italic">
                    "{selectedProductDetails.description}"
                  </p>
                </div>
                
                <div className="grid grid-cols-2 gap-3 pt-3 border-t border-zinc-900">
                  <div>
                    <h5 className="text-[8px] uppercase tracking-wider text-zinc-500 font-extrabold">Aplicação</h5>
                    <p className="text-[10px] text-zinc-400 mt-0.5">Uso Diário / Profissional</p>
                  </div>
                  <div>
                    <h5 className="text-[8px] uppercase tracking-wider text-zinc-500 font-extrabold">Fragrância</h5>
                    <p className="text-[10px] text-zinc-400 mt-0.5">Amadeirado Premium</p>
                  </div>
                </div>
              </div>

              <GlassButton
                onClick={() => {
                  addToCart(selectedProductDetails);
                  setSelectedProductDetails(null);
                }}
                disabled={selectedProductDetails.stock <= 0}
                size="default"
                className="w-full btn-magnetic"
                style={{ '--btn-glow': `linear-gradient(135deg, ${accent} 0%, transparent 100%)` } as any}
                contentClassName="flex items-center justify-center gap-2 font-black uppercase text-xs tracking-wider w-full"
              >
                <ShoppingBag size={15} />
                Adicionar ao Carrinho
              </GlassButton>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ═══ SHOPPING CART DRAWER ═══ */}
      <AnimatePresence>
        {showCartDrawer && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowCartDrawer(false)}
            className="fixed inset-0 bg-black/85 backdrop-blur-sm z-[82] flex justify-end"
          >
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 200 }}
              onClick={e => e.stopPropagation()}
              className="w-full max-w-sm h-full flex flex-col justify-between p-6 relative bg-zinc-950 border-l border-zinc-900 shadow-2xl"
            >
              <div>
                {/* Header */}
                <div className="flex items-center justify-between pb-5 border-b border-zinc-900 mb-5">
                  <div className="flex items-center gap-2">
                    <ShoppingBag size={18} style={{ color: accent }} />
                    <h3 className="text-base font-black text-zinc-100 font-display">Seu Carrinho</h3>
                  </div>
                  <button onClick={() => setShowCartDrawer(false)} className="w-8 h-8 rounded-full flex items-center justify-center bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white">
                    <X size={14} />
                  </button>
                </div>

                {/* Items List */}
                {cart.length > 0 ? (
                  <div className="space-y-4 max-h-[65vh] overflow-y-auto pr-1">
                    {cart.map((item) => (
                      <div key={item.product.id} className="flex items-center gap-3.5 p-3 rounded-xl bg-zinc-900/40 border border-zinc-900">
                        <div className="w-12 h-12 rounded-lg overflow-hidden bg-zinc-950 flex items-center justify-center flex-shrink-0">
                          <img src={item.product._imageUrl} alt="" className="w-full h-full object-cover" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-bold text-xs text-zinc-200 truncate">{item.product.name}</h4>
                          <span className="text-[10px] font-black mt-1 block" style={{ color: accent }}>R$ {Number(item.product.price).toFixed(2)}</span>
                          
                          {/* Quantity Controls */}
                          <div className="flex items-center gap-2 mt-2">
                            <button onClick={() => updateCartQuantity(item.product.id, -1)} className="w-5 h-5 rounded bg-zinc-800 text-[10px] font-bold text-zinc-300 hover:bg-zinc-700">-</button>
                            <span className="text-xs font-bold text-zinc-300 w-4 text-center">{item.quantity}</span>
                            <button onClick={() => updateCartQuantity(item.product.id, 1)} className="w-5 h-5 rounded bg-zinc-800 text-[10px] font-bold text-zinc-300 hover:bg-zinc-700">+</button>
                          </div>
                        </div>
                        <button onClick={() => removeFromCart(item.product.id)} className="text-zinc-500 hover:text-rose-400 p-1.5 transition-colors">
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-20">
                    <ShoppingBag size={40} className="mx-auto mb-4 text-zinc-800" />
                    <p className="text-sm font-bold text-zinc-400">Carrinho vazio</p>
                    <p className="text-xs text-zinc-600 mt-1">Explore os produtos e monte seu carrinho.</p>
                  </div>
                )}
              </div>

              {/* Drawer Footer */}
              <div className="border-t border-zinc-900 pt-5 mt-5">
                <div className="flex items-center justify-between mb-4.5">
                  <span className="text-xs text-zinc-500 uppercase tracking-widest font-extrabold">Subtotal</span>
                  <span className="text-lg font-black text-zinc-100" style={{ color: accent }}>R$ {cartSubtotal.toFixed(2)}</span>
                </div>
                
                <GlassButton
                  disabled={cart.length === 0}
                  onClick={() => {
                    setShowCartDrawer(false);
                    setShowCheckoutModal(true);
                  }}
                  size="default"
                  className="w-full btn-magnetic"
                  style={cart.length > 0 ? {
                    '--btn-glow': `linear-gradient(135deg, ${accent} 0%, transparent 100%)`
                  } as any : { background: 'rgba(255,255,255,0.03)' }}
                  contentClassName="flex items-center justify-center gap-1.5 font-black uppercase text-xs tracking-wider w-full"
                >
                  <span>Finalizar Compra</span>
                  <ChevronRight size={14} />
                </GlassButton>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ═══ CHECKOUT MODAL (Com Simulação de Pix QR Code) ═══ */}
      <AnimatePresence>
        {showCheckoutModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/90 backdrop-blur-md z-[90] flex items-end sm:items-center justify-center p-4"
          >
            <motion.div
              initial={{ y: 50, scale: 0.96 }}
              animate={{ y: 0, scale: 1 }}
              exit={{ y: 50, scale: 0.96 }}
              className="w-full max-w-sm rounded-[32px] overflow-hidden p-6 relative border border-zinc-800 bg-zinc-950"
              style={{
                boxShadow: `0 25px 50px rgba(0,0,0,0.8), 0 0 50px rgba(${accentRgb}, 0.05)`,
              }}
            >
              <div className="flex items-center justify-between pb-4 border-b border-zinc-900 mb-5">
                <div>
                  <span className="text-[8px] uppercase tracking-[0.25em] font-extrabold" style={{ color: accent }}>Checkout Loja</span>
                  <h3 className="text-base font-black text-zinc-100 font-display">Finalizar Pedido</h3>
                </div>
                <GlassButton
                    onClick={() => setShowCheckoutModal(false)}
                    size="default"
                    className="w-full btn-magnetic"
                    style={{ '--btn-glow': `linear-gradient(135deg, ${accent} 0%, transparent 100%)` } as any}
                    contentClassName="flex items-center justify-center font-black uppercase tracking-widest w-full"
                  >
                    Fechar Recibo
                  </GlassButton>
              </div>

              {/* STEP 1: FORM DE DADOS */}
              {checkoutStep === 'form' && (
                <div className="space-y-4">
                  <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10">
                    <p className="text-[10px] text-amber-300 leading-relaxed">
                      <strong className="uppercase tracking-wider">Modo demonstração:</strong> este checkout é simulado, nenhum pagamento real é processado e o pedido não é enviado ao barbeiro.
                    </p>
                  </div>
                  <div>
                    <label className="text-[8px] uppercase tracking-widest text-zinc-500 font-bold block mb-1.5">Seu Nome</label>
                    <input 
                      type="text" 
                      placeholder="Ex: Rafael Silva"
                      value={checkoutForm.name}
                      onChange={e => setCheckoutForm(prev => ({ ...prev, name: e.target.value }))}
                      className="w-full px-4 py-3 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-zinc-700"
                    />
                  </div>
                  <div>
                    <label className="text-[8px] uppercase tracking-widest text-zinc-500 font-bold block mb-1.5">Telefone de Contato</label>
                    <input 
                      type="text" 
                      placeholder="Ex: (11) 99999-9999"
                      value={checkoutForm.phone}
                      onChange={e => setCheckoutForm(prev => ({ ...prev, phone: e.target.value }))}
                      className="w-full px-4 py-3 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-zinc-700"
                    />
                  </div>
                  <div>
                    <label className="text-[8px] uppercase tracking-widest text-zinc-500 font-bold block mb-1.5">Forma de Retirada</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button 
                        type="button" 
                        onClick={() => setCheckoutForm(prev => ({ ...prev, pickupOption: 'salon' }))}
                        className="py-2.5 rounded-xl text-[10px] uppercase font-bold tracking-wider border transition-all"
                        style={{
                          borderColor: checkoutForm.pickupOption === 'salon' ? accent : 'rgba(255,255,255,0.05)',
                          background: checkoutForm.pickupOption === 'salon' ? `rgba(${accentRgb}, 0.12)` : 'transparent',
                          color: checkoutForm.pickupOption === 'salon' ? accent : '#a1a1aa',
                        }}
                      >
                        Retirar no Salão
                      </button>
                      <button 
                        type="button" 
                        onClick={() => setCheckoutForm(prev => ({ ...prev, pickupOption: 'delivery' }))}
                        className="py-2.5 rounded-xl text-[10px] uppercase font-bold tracking-wider border transition-all"
                        style={{
                          borderColor: checkoutForm.pickupOption === 'delivery' ? accent : 'rgba(255,255,255,0.05)',
                          background: checkoutForm.pickupOption === 'delivery' ? `rgba(${accentRgb}, 0.12)` : 'transparent',
                          color: checkoutForm.pickupOption === 'delivery' ? accent : '#a1a1aa',
                        }}
                      >
                        Receber em Casa
                      </button>
                    </div>
                  </div>

                  {checkoutForm.pickupOption === 'delivery' && (
                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}>
                      <label className="text-[8px] uppercase tracking-widest text-zinc-500 font-bold block mb-1.5">Endereço Completo</label>
                      <input 
                        type="text" 
                        placeholder="Rua, número, bairro, cidade"
                        value={checkoutForm.address}
                        onChange={e => setCheckoutForm(prev => ({ ...prev, address: e.target.value }))}
                        className="w-full px-4 py-3 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-zinc-700"
                      />
                    </motion.div>
                  )}

                  <GlassButton
                    onClick={handleSimulatePayment}
                    size="default"
                    className="w-full mt-4 btn-magnetic"
                    style={{ '--btn-glow': `linear-gradient(135deg, ${accent} 0%, transparent 100%)` } as any}
                    contentClassName="flex items-center justify-center font-black uppercase tracking-widest w-full"
                  >
                    Gerar Pix Copia e Cola
                  </GlassButton>
                </div>
              )}

              {/* STEP 2: PIX QR CODE GENERATION SCREEN */}
              {checkoutStep === 'payment' && (
                <div className="text-center space-y-4">
                  <p className="text-xs text-zinc-400">QR Code de demonstração (simulado, não é uma cobrança real):</p>
                  
                  {/* Generated QR Code design */}
                  <div className="relative w-44 h-44 mx-auto p-3 bg-white rounded-2xl flex items-center justify-center shadow-2xl" style={{ border: `3px solid ${accent}` }}>
                    {/* Simulated elegant vector QR Code */}
                    <div className="w-full h-full flex flex-col justify-between p-1 bg-white">
                      <div className="flex justify-between">
                        <div className="w-9 h-9 border-[6px] border-zinc-950 rounded bg-white" />
                        <div className="w-9 h-9 border-[6px] border-zinc-950 rounded bg-white" />
                      </div>
                      <div className="flex justify-center items-center flex-1 my-2">
                        {/* QR Code center brand icon */}
                        <div className="w-6 h-6 rounded bg-[#0a0908] flex items-center justify-center font-bold text-[10px] text-white">NW</div>
                      </div>
                      <div className="flex justify-between items-end">
                        <div className="w-9 h-9 border-[6px] border-zinc-950 rounded bg-white" />
                        <div className="w-9 h-9 flex flex-wrap gap-1.5 p-1">
                          <div className="w-2.5 h-2.5 bg-zinc-950 rounded-sm" />
                          <div className="w-2.5 h-2.5 bg-zinc-950 rounded-sm" />
                        </div>
                      </div>
                    </div>
                    {/* Inner tech neon corner glow */}
                    <div className="absolute -inset-1 rounded-2xl border border-dashed pointer-events-none animate-pulse" style={{ borderColor: accent }} />
                  </div>

                  <span className="text-lg font-black block" style={{ color: accent }}>R$ {cartSubtotal.toFixed(2)}</span>

                  <div className="p-3 bg-zinc-900 border border-zinc-800 rounded-xl max-w-[280px] mx-auto">
                    <span className="text-[8px] uppercase tracking-wider text-zinc-500 font-extrabold block">Pix Copia e Cola</span>
                    <p className="text-[10px] text-zinc-300 font-mono mt-1 break-all select-all">
                      00020126360014br.gov.bcb.pix0114+55119999999995204000053039865802BR5915NWBR_STORE6009Sao_Paulo62070503***6304D1B5
                    </p>
                  </div>

                  <div className="flex gap-2.5 pt-3">
                    <button 
                      onClick={() => setCheckoutStep('form')}
                      className="px-4 py-3.5 rounded-xl text-xs font-bold uppercase tracking-wider bg-zinc-900 text-zinc-400 hover:text-white transition-colors"
                    >
                      Voltar
                    </button>
                    <GlassButton
                      onClick={handleConfirmSimulatedPayment}
                      disabled={simulatingPayment}
                      size="default"
                      className="flex-1 btn-magnetic"
                      style={{ '--btn-glow': `linear-gradient(135deg, ${accent} 0%, transparent 100%)` } as any}
                      contentClassName="flex items-center justify-center font-black uppercase tracking-widest w-full"
                    >
                      {simulatingPayment ? 'Confirmando...' : 'Simular Confirmação (Demo)'}
                    </GlassButton>
                  </div>
                </div>
              )}

              {/* STEP 3: ORDER SUCCESS SCREEN */}
              {checkoutStep === 'success' && (
                <div className="text-center space-y-4">
                  <div className="w-14 h-14 rounded-full mx-auto bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
                    <CheckCircle size={24} className="text-emerald-400 animate-bounce" />
                  </div>
                  
                  <h3 className="text-lg font-black text-zinc-100 font-display">Demonstração Concluída!</h3>
                  <p className="text-xs text-zinc-500 leading-relaxed">
                    Este foi um checkout simulado. Combine a retirada/entrega diretamente com o barbeiro pelo WhatsApp.
                  </p>

                  <div className="text-left p-4 rounded-2xl bg-zinc-900 border border-zinc-850 space-y-2">
                    <span className="text-[8px] uppercase tracking-widest text-zinc-500 font-extrabold block">Resumo do Recibo</span>
                    
                    <div className="grid grid-cols-2 text-[10px] text-zinc-400 pt-1">
                      <span>Cliente:</span>
                      <span className="text-right text-zinc-200 font-bold">{checkoutForm.name}</span>
                      <span>Forma:</span>
                      <span className="text-right text-zinc-200 font-bold">
                        {checkoutForm.pickupOption === 'salon' ? 'Retirar no Salão' : 'Receber em Casa'}
                      </span>
                    </div>

                    <div className="border-t border-zinc-800/80 my-2 pt-2 text-[10px] text-zinc-300">
                      🎁 Apresente o seu nome na recepção da barbearia para retirar os produtos!
                    </div>
                  </div>

                  {barber && (
                    <ReviewPrompt
                      barberProfileId={id!}
                      googleQuery={[barber.shopName, barber.address, barber.neighborhood, barber.city, barber.state].filter(Boolean).join(', ')}
                      accent={accent}
                      className="text-left"
                    />
                  )}

                  <GlassButton
                    onClick={() => setShowCheckoutModal(false)}
                    size="default"
                    className="w-full btn-magnetic"
                    style={{ '--btn-glow': `linear-gradient(135deg, ${accent} 0%, transparent 100%)` } as any}
                    contentClassName="flex items-center justify-center font-black uppercase tracking-widest w-full"
                  >
                    Fechar Recibo
                  </GlassButton>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ═══ FIDELIX LOYALTY CARD BOTTOM MODAL ═══ */}
      <AnimatePresence>
        {showLoyaltyModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowLoyaltyModal(false)}
            className="fixed inset-0 bg-black/85 backdrop-blur-md z-[90] flex items-end sm:items-center justify-center p-4"
          >
            <motion.div
              initial={{ y: '100%', opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '100%', opacity: 0 }}
              transition={{ type: 'spring', damping: 25, stiffness: 220 }}
              onClick={e => e.stopPropagation()}
              className="w-full max-w-sm rounded-[32px] overflow-hidden p-6 relative border border-zinc-800"
              style={{
                background: 'linear-gradient(168deg, #101010 0%, #060606 100%)',
                boxShadow: `0 25px 50px rgba(0,0,0,0.8), 0 0 50px rgba(${accentRgb}, 0.05)`,
              }}
            >
              {/* Decorative glows inside card modal */}
              <div className="absolute top-0 right-0 w-32 h-32 rounded-full pointer-events-none filter blur-[40px]"
                style={{ background: `radial-gradient(circle, rgba(${accentRgb}, 0.12) 0%, transparent 70%)` }} />
              <div className="absolute bottom-0 left-0 w-32 h-32 rounded-full pointer-events-none filter blur-[40px]"
                style={{ background: 'radial-gradient(circle, rgba(249,115,22,0.06) 0%, transparent 70%)' }} />

              {/* Modal Header */}
              <div className="flex items-center justify-between mb-5 relative z-10">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-[0.3em]" style={{ color: accent }}>Programa de Fidelidade</span>
                  <h3 className="text-lg font-black text-zinc-100 font-display">{barber.shopName}</h3>
                </div>
                <button onClick={() => setShowLoyaltyModal(false)} className="w-8 h-8 rounded-full flex items-center justify-center bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white transition-colors">
                  <X size={14} />
                </button>
              </div>

              {myLoyaltySubForThisBarber ? (
                <div className="rounded-2xl p-5 mb-2 border relative overflow-hidden text-center"
                  style={{ background: 'linear-gradient(135deg, #1a1a1a 0%, #0d0d0d 100%)', borderColor: `rgba(${accentRgb}, 0.2)` }}>
                  <p className="text-xs font-black uppercase tracking-widest" style={{ color: accent }}>
                    {myLoyaltySubForThisBarber.status === 'Active' ? 'Assinatura Ativa' : 'Aguardando Confirmação de Pagamento'}
                  </p>
                  <h4 className="text-lg font-black text-white mt-1">{myLoyaltySubForThisBarber.loyaltyPlanName}</h4>
                  {myLoyaltySubForThisBarber.status === 'Active' && (
                    <p className="text-xs text-zinc-400 mt-2">
                      {myLoyaltySubForThisBarber.cutsPerMonth == null
                        ? 'Cortes ilimitados neste mês'
                        : `${myLoyaltySubForThisBarber.cutsRemainingThisPeriod ?? 0} de ${myLoyaltySubForThisBarber.cutsPerMonth} cortes restantes`}
                    </p>
                  )}
                  {myLoyaltySubForThisBarber.status === 'PendingPayment' && (
                    <p className="text-xs text-zinc-400 mt-2">Combine o pagamento (Pix/dinheiro) com o barbeiro para ativar.</p>
                  )}
                  {myLoyaltySubForThisBarber.status === 'Active' && (myLoyaltySubForThisBarber.cutsRemainingThisPeriod ?? 1) !== 0 && (
                    <RecurringBookingPanel subscription={myLoyaltySubForThisBarber} accent={accent} accentRgb={accentRgb} />
                  )}
                </div>
              ) : (loyaltyPlans || []).length === 0 ? (
                <p className="text-xs text-zinc-500 text-center py-8">Nenhum plano disponível no momento.</p>
              ) : (
                <div className="space-y-3 mb-2">
                  {(loyaltyPlans || []).map(plan => (
                    <div key={plan.id} className="rounded-2xl p-4 border relative overflow-hidden"
                      style={{ background: 'linear-gradient(135deg, #1a1a1a 0%, #0d0d0d 100%)', borderColor: `rgba(${accentRgb}, 0.15)` }}>
                      <div className="flex items-center justify-between mb-1">
                        <h4 className="text-sm font-black text-white">{plan.name}</h4>
                        <span className="text-base font-black" style={{ color: accent }}>R$ {plan.monthlyPrice.toFixed(2)}<span className="text-[9px] text-zinc-500 font-semibold">/mês</span></span>
                      </div>
                      {plan.description && <p className="text-[11px] text-zinc-400 mb-1">{plan.description}</p>}
                      <p className="text-[11px] font-bold" style={{ color: accent }}>
                        {plan.cutsPerMonth == null ? 'Cortes ilimitados' : `${plan.cutsPerMonth} corte(s) por mês`}
                      </p>
                      <p className="text-[10px] text-zinc-500 mt-1">Válido para: {plan.eligibleServiceNames.join(', ')}</p>
                      <motion.button
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        disabled={subscribeLoyaltyMutation.isPending}
                        onClick={() => subscribeLoyaltyMutation.mutate(plan.id)}
                        className="w-full mt-3 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest disabled:opacity-50"
                        style={{ background: `linear-gradient(135deg, ${accent}, rgba(${accentRgb}, 0.8))`, color: '#080808' }}
                      >
                        {subscribeLoyaltyMutation.isPending ? 'Enviando...' : 'Assinar Plano'}
                      </motion.button>
                    </div>
                  ))}
                </div>
              )}

              {barber?.fidelixUrl && (
                <p className="text-[10px] text-zinc-500 text-center mt-3">
                  Esta barbearia também está no Fidelix — <a href={barber.fidelixUrl} target="_blank" rel="noopener noreferrer" className="underline" style={{ color: accent }}>ver cartão Fidelix</a>
                </p>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ═══ IMAGE LIGHTBOX ═══ */}
      <AnimatePresence>
        {lightboxIndex !== null && barber?.photos?.[lightboxIndex] && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/95"
            onClick={() => setLightboxIndex(null)}
          >
            <button
              onClick={() => setLightboxIndex(null)}
              className="absolute top-4 right-4 w-9 h-9 rounded-full flex items-center justify-center bg-zinc-900 border border-zinc-800 text-white z-10"
            >
              <X size={16} />
            </button>

            {barber.photos.length > 1 && (
              <>
                <button
                  onClick={e => { e.stopPropagation(); setLightboxIndex(i => (i! - 1 + barber.photos.length) % barber.photos.length); }}
                  className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full flex items-center justify-center bg-zinc-900 border border-zinc-800 text-white z-10"
                >
                  <ChevronRight size={16} className="rotate-180" />
                </button>
                <button
                  onClick={e => { e.stopPropagation(); setLightboxIndex(i => (i! + 1) % barber.photos.length); }}
                  className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full flex items-center justify-center bg-zinc-900 border border-zinc-800 text-white z-10"
                >
                  <ChevronRight size={16} />
                </button>
              </>
            )}

            <div className="flex flex-col items-center gap-3 max-w-full" onClick={e => e.stopPropagation()}>
              <img
                src={barber.photos[lightboxIndex].url}
                className="max-w-full max-h-[75vh] rounded-xl object-contain shadow-2xl"
              />
              {barber.photos[lightboxIndex].description && (
                <p className="text-xs text-zinc-300 text-center max-w-md">{barber.photos[lightboxIndex].description}</p>
              )}
              {barber.photos.length > 1 && (
                <p className="text-[10px] text-zinc-500 uppercase tracking-widest">{lightboxIndex + 1} / {barber.photos.length}</p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

          </div>
        </div>
      </div>      {/* ═══ CLIENT PROFILE MODAL ═══ */}
      <AnimatePresence>
        {showProfileModal && user && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowProfileModal(false)}
            className="fixed inset-0 bg-black/85 backdrop-blur-md z-[90] flex items-end sm:items-center justify-center p-4"
          >
            <motion.div
              initial={{ y: '100%', opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '100%', opacity: 0 }}
              transition={{ type: 'spring', damping: 25, stiffness: 220 }}
              onClick={e => e.stopPropagation()}
              className="w-full max-w-sm rounded-[32px] overflow-hidden p-6 relative border border-zinc-800"
              style={{
                background: 'linear-gradient(168deg, #101010 0%, #060606 100%)',
                boxShadow: `0 25px 50px rgba(0,0,0,0.8), 0 0 50px rgba(${accentRgb}, 0.05)`,
              }}
            >
              {/* Decorative glows inside card modal */}
              <div className="absolute top-0 right-0 w-32 h-32 rounded-full pointer-events-none filter blur-[40px]"
                style={{ background: `radial-gradient(circle, rgba(${accentRgb}, 0.12) 0%, transparent 70%)` }} />

              {/* Modal Header */}
              <div className="flex items-center justify-between mb-5 relative z-10">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-[0.3em]" style={{ color: accent }}>Minha Conta</span>
                  <h3 className="text-lg font-black text-zinc-100 font-display">Seus Dados</h3>
                </div>
                <button onClick={() => setShowProfileModal(false)} className="w-8 h-8 rounded-full flex items-center justify-center bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white transition-colors">
                  <X size={14} />
                </button>
              </div>

              {/* Modal Body */}
              <form onSubmit={handleUpdateProfile} className="space-y-4 relative z-10">
                <div className="flex flex-col items-center mb-4">
                  <div className="w-16 h-16 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center text-xl font-bold text-white shadow-inner mb-2">
                    {user.name?.[0]?.toUpperCase() || 'U'}
                  </div>
                  <span className="text-[10px] uppercase font-bold tracking-widest text-zinc-500">Cliente</span>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-[9px] text-zinc-500 font-black uppercase tracking-wider mb-1">Email (Não editável)</label>
                    <input 
                      type="text" 
                      value={user.email} 
                      disabled 
                      className="w-full bg-zinc-950/60 border border-zinc-900 rounded-xl px-3 py-2.5 text-xs text-zinc-500 cursor-not-allowed"
                    />
                  </div>

                  <div>
                    <label className="block text-[9px] text-zinc-400 font-black uppercase tracking-wider mb-1">Nome Completo</label>
                    <input 
                      type="text" 
                      value={profileName} 
                      onChange={e => setProfileName(e.target.value)} 
                      className="w-full bg-zinc-950/90 border border-zinc-800 focus:border-[#c9a35a] rounded-xl px-3 py-2.5 text-xs text-white outline-none transition-colors"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[9px] text-zinc-400 font-black uppercase tracking-wider mb-1">Telefone / WhatsApp</label>
                    <input 
                      type="text" 
                      value={profilePhone} 
                      onChange={e => setProfilePhone(e.target.value)} 
                      className="w-full bg-zinc-950/90 border border-zinc-800 focus:border-[#c9a35a] rounded-xl px-3 py-2.5 text-xs text-white outline-none transition-colors"
                    />
                  </div>
                </div>

                <div className="pt-2 space-y-2">
                  <button 
                    type="submit" 
                    disabled={isUpdatingProfile}
                    className="w-full py-3 rounded-xl text-xs font-black uppercase tracking-widest text-center shadow-lg transition-all"
                    style={{ background: `linear-gradient(135deg, ${accent}, rgba(${accentRgb}, 0.8))`, color: '#08080a' }}
                  >
                    {isUpdatingProfile ? 'Salvando...' : 'Salvar Alterações'}
                  </button>
                  
                  <button 
                    type="button" 
                    onClick={handleLogout}
                    className="w-full py-3 rounded-xl border border-rose-500/20 hover:border-rose-500/40 bg-rose-500/5 hover:bg-rose-500/10 text-rose-400 text-xs font-black uppercase tracking-widest text-center transition-all flex items-center justify-center gap-1.5"
                  >
                    <LogOut size={13} /> Sair da Conta
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ═══ BOOKING FLOW MODAL ═══ */}
      {barber && (
        <BookingFlowModal
          isOpen={showBooking}
          onClose={() => setShowBooking(false)}
          barberInfo={barber}
          initialServiceId={selectedService?.id || null}
          themeAccent={accent}
          themeAccentRgb={accentRgb}
          onViewAppointments={() => setShowMyAppointments(true)}
        />
      )}

      {/* ═══ MY APPOINTMENTS PANEL ═══ */}
      <MyAppointmentsPanel
        isOpen={showMyAppointments}
        onClose={() => setShowMyAppointments(false)}
      />

      {/* ═══ AUTH POPUP ═══ */}
      <AuthPopup
        isOpen={showAuthPopup}
        onClose={() => setShowAuthPopup(false)}
        onSuccess={() => {
          if (pendingAuthAction) {
            pendingAuthAction();
            setPendingAuthAction(null);
          }
        }}
      />
    </div>
  );
}