import { useState, useRef, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MapPin, Clock, MessageCircle, Scissors, Calendar, CheckCircle,
  Star, ShoppingBag, Sparkles, Image as ImageIcon, ChevronRight, X, ChevronLeft,
  Plus, Minus, ShoppingCart, Trash2, Navigation, Award, Phone, ShieldCheck, Heart,
  Gift, Ticket, Crosshair, Loader2, Tag,
} from 'lucide-react';
import { barbersApi, appointmentsApi, reviewsApi, couponsApi, upsellsApi } from '../api/services';
import type { UserCouponItem } from '../api/services';
import { api } from '../api/client';
import { useAuth } from '../contexts/AuthContext';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import toast from 'react-hot-toast';
import type { Service } from '../types';
import { BookingFlowModal } from '../components/BookingFlowModal';
import { AuthPopup } from '../components/auth/AuthPopup';
import { MyAppointmentsPanel } from '../components/appointments/MyAppointmentsPanel';
import { registerAppointmentsPanel } from '../utils/appointmentsPanelBus';
import { CouponTicket } from '../components/CouponTicket';
import { FidelixCard } from '../components/FidelixCard';

const EASE = [0.22, 1, 0.36, 1] as [number, number, number, number];

const CATEGORY_ICONS: Record<string, string> = {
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

interface CartItem { product: any; qty: number; }

export function BarberProfilePage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [showAuthPopup, setShowAuthPopup] = useState(false);
  const [pendingAuthAction, setPendingAuthAction] = useState<(() => void) | null>(null);
  const [showMyAppointments, setShowMyAppointments] = useState(false);
  const requireAuth = (action: () => void) => {
    if (user) { action(); return; }
    setPendingAuthAction(() => action);
    setShowAuthPopup(true);
  };

  const openMyAppointmentsRef = useRef<() => void>(() => {});
  useEffect(() => {
    openMyAppointmentsRef.current = () => requireAuth(() => setShowMyAppointments(true));
  });
  useEffect(() => {
    registerAppointmentsPanel(() => openMyAppointmentsRef.current());
    return () => registerAppointmentsPanel(null);
  }, []);

  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [showBooking, setShowBooking] = useState(false);
  const [carouselIdx, setCarouselIdx] = useState(0);
  const [selectedProduct, setSelectedProduct] = useState<any | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [showCart, setShowCart] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string>('todos');
  const [isLiked, setIsLiked] = useState(false);

  const cartCount = cart.reduce((sum, i) => sum + i.qty, 0);
  const cartTotal = cart.reduce((sum, i) => sum + i.qty * Number(i.product.price), 0);

  const addToCart = (product: any) => {
    setCart(prev => {
      const existing = prev.find(i => i.product.id === product.id);
      if (existing) return prev.map(i => i.product.id === product.id ? { ...i, qty: i.qty + 1 } : i);
      return [...prev, { product, qty: 1 }];
    });
    toast.success(`${product.name} adicionado ao carrinho!`);
  };

  const updateCartQty = (pid: string, d: number) => {
    setCart(prev => prev.map(i => i.product.id !== pid ? i : { ...i, qty: Math.max(1, i.qty + d) }));
  };

  const removeFromCart = (pid: string) => {
    setCart(prev => prev.filter(i => i.product.id !== pid));
    toast.error('Produto removido');
  };

  const { data: barber, isLoading } = useQuery({
    queryKey: ['barber', id], queryFn: () => barbersApi.getById(id!), enabled: !!id,
  });
  const { data: reviews } = useQuery({
    queryKey: ['reviews', id], queryFn: () => barbersApi.getReviews(id!), enabled: !!id,
  });
  const { data: storeProducts } = useQuery({
    queryKey: ['store-products-profile'],
    queryFn: () => api.get('/store/products').then(r => r.data),
    enabled: !!id,
  });
  const { data: activeUpsells } = useQuery({
    queryKey: ['barber-upsells-profile', id],
    queryFn: () => upsellsApi.getByBarber(id!),
    enabled: !!id,
  });

  const qc = useQueryClient();
  const { data: myAppointments } = useQuery({
    queryKey: ['my-appointments'],
    queryFn: () => appointmentsApi.getMine(),
    enabled: !!user && !!id,
  });
  
  const reviewableAppointment = (myAppointments || []).find(
    a => a.barberProfileId === id && a.status === 'Completed' && !a.hasReview
  );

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

  const openGoogleReview = () => {
    if (!barber) return;
    const query = encodeURIComponent([barber.shopName, barber.address, barber.neighborhood, barber.city, barber.state].filter(Boolean).join(', '));
    window.open(`https://www.google.com/maps/search/?api=1&query=${query}`, '_blank');
  };

  // ─── Cupons ───
  const { data: activeCoupons } = useQuery({
    queryKey: ['coupons-active'],
    queryFn: () => couponsApi.getActive(),
    enabled: !!id,
  });
  const { data: myCoupons } = useQuery({
    queryKey: ['my-coupons'],
    queryFn: () => couponsApi.getMyCoupons(),
    enabled: !!user,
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

  // ─── Mapa / localização / Waze ───
  const [mapReady, setMapReady] = useState(false);
  const [userPos, setUserPos] = useState<{ lat: number; lng: number } | null>(null);
  const [locatingUser, setLocatingUser] = useState(false);
  const barberLat = barber?.latitude;
  const barberLng = barber?.longitude;

  const distanceKm = (() => {
    if (!userPos || !barberLat || !barberLng) return null;
    const R = 6371;
    const dLat = (barberLat - userPos.lat) * Math.PI / 180;
    const dLng = (barberLng - userPos.lng) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(userPos.lat * Math.PI / 180) * Math.cos(barberLat * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  })();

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
    const el = document.getElementById('barber-profile-map');
    if (!el) return;
    if ((el as any)._leaflet_id) { (el as any)._leaflet_id = null; el.innerHTML = ''; }

    let map: any;
    import('leaflet').then(leaflet => {
      const L = leaflet.default;
      map = L.map('barber-profile-map', { scrollWheelZoom: false, dragging: false, zoomControl: false, attributionControl: false })
        .setView([barberLat, barberLng], 15);

      L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', { maxZoom: 19 }).addTo(map);

      const icon = L.divIcon({
        className: 'profile-map-pin',
        html: `<div style="width:28px;height:28px;background:#08080a;border:2px solid #c9a35a;border-radius:50% 50% 50% 0;transform:rotate(-45deg);box-shadow:0 4px 10px rgba(0,0,0,0.5), 0 0 12px rgba(201,163,90,0.5);display:flex;align-items:center;justify-content:center;">
          <div style="width:10px;height:10px;background:#c9a35a;border-radius:50%;"></div>
        </div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 28],
      });
      L.marker([barberLat, barberLng], { icon }).addTo(map);

      if (userPos) {
        const userIcon = L.divIcon({
          className: 'profile-map-user',
          html: `<div style="position:relative;display:flex;align-items:center;justify-content:center;">
            <div style="position:absolute;width:20px;height:20px;background:rgba(56,189,248,0.35);border-radius:50%;"></div>
            <div style="width:12px;height:12px;background:#38bdf8;border:2px solid white;border-radius:50%;box-shadow:0 0 8px rgba(56,189,248,0.8);"></div>
          </div>`,
          iconAnchor: [10, 10],
        });
        L.marker([userPos.lat, userPos.lng], { icon: userIcon }).addTo(map);
        L.polyline([[userPos.lat, userPos.lng], [barberLat, barberLng]], { color: '#c9a35a', weight: 2, dashArray: '6, 6', opacity: 0.7 }).addTo(map);
        map.fitBounds([[userPos.lat, userPos.lng], [barberLat, barberLng]], { padding: [24, 24] });
      }
    });

    return () => { map?.remove(); };
  }, [mapReady, barberLat, barberLng, userPos]);

  const handleWhatsApp = async () => {
    if (!barber) return;
    const data = await barbersApi.getWhatsAppLink(id!);
    window.open(data.link, '_blank');
  };

  const openMaps = () => {
    if (!barber) return;
    const addr = [barber.address, barber.neighborhood, barber.city].filter(Boolean).join(', ');
    window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addr || barber.shopName)}`, '_blank');
  };

  const carouselPhotos = barber?.photos || [];
  const products = (storeProducts as any[]) || [];

  useEffect(() => {
    if (carouselPhotos.length <= 1) return;
    const t = setInterval(() => setCarouselIdx(p => (p + 1) % carouselPhotos.length), 5000);
    return () => clearInterval(t);
  }, [carouselPhotos.length]);

  if (isLoading) return (
    <div className="min-h-screen relative" style={{ background: '#08080a' }}>
      <div className="h-80 animate-pulse" style={{ background: '#121218' }} />
      <div className="max-w-6xl mx-auto px-4 -mt-16 space-y-6">
        <div className="h-28 rounded-3xl animate-pulse" style={{ background: '#121218' }} />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <div className="h-44 rounded-2xl animate-pulse" style={{ background: '#121218' }} />
            <div className="h-72 rounded-2xl animate-pulse" style={{ background: '#121218' }} />
          </div>
          <div className="h-96 rounded-2xl animate-pulse" style={{ background: '#121218' }} />
        </div>
      </div>
    </div>
  );

  if (!barber) return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: '#08080a' }}>
      <div className="text-center">
        <Scissors size={40} style={{ color: '#c9a35a', margin: '0 auto 16px' }} />
        <p className="text-lg font-semibold text-zinc-300">Barbeiro não encontrado</p>
      </div>
    </div>
  );

  const services = barber.services || [];
  const upsellByServiceId = new Map((activeUpsells || []).filter(u => u.serviceId).map(u => [u.serviceId as string, u]));
  const serviceCategories = ['todos', ...Array.from(new Set(services.map((s: any) => s.category || 'Outros'))), ...(upsellByServiceId.size > 0 ? ['oferta'] : [])];

  const filteredServices = activeCategory === 'todos'
    ? services
    : activeCategory === 'oferta'
      ? services.filter((s: any) => upsellByServiceId.has(s.id))
      : services.filter((s: any) => s.category === activeCategory);

  return (
    <div className="min-h-screen pb-16 relative" style={{ background: '#08080a' }}>
      
      {/* ═══ FLOATING CART ═══ */}
      <AnimatePresence>
        {cartCount > 0 && (
          <motion.button initial={{ scale: 0, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0, y: 20 }}
            whileTap={{ scale: 0.95 }} onClick={() => setShowCart(true)}
            className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-6 py-4 rounded-2xl font-black uppercase text-xs tracking-wider"
            style={{ 
              background: 'linear-gradient(135deg, #c9a35a, #8d6f35)', 
              color: '#08080a',
              boxShadow: '0 8px 30px rgba(201, 163, 90, 0.4)' 
            }}
          >
            <ShoppingCart size={16} />
            <span>{cartCount} Itens · R$ {cartTotal.toFixed(0)}</span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* ═══ CART DRAWER ═══ */}
      <AnimatePresence>
        {showCart && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setShowCart(false)} className="fixed inset-0 z-50 bg-black/75 backdrop-blur-[2px]" />
            <motion.div initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed top-0 right-0 bottom-0 z-50 w-full max-w-md flex flex-col"
              style={{ background: '#111112', borderLeft: '1px solid rgba(255, 255, 255, 0.08)' }}>
              
              <div className="flex items-center justify-between p-5 border-b border-zinc-900">
                <div className="flex items-center gap-3">
                  <ShoppingCart size={18} className="text-[#c9a35a]" />
                  <h2 className="text-sm font-black text-white uppercase tracking-widest">Seu Carrinho</h2>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-zinc-900 text-zinc-400 font-bold">{cartCount}</span>
                </div>
                <button onClick={() => setShowCart(false)} className="w-8 h-8 rounded-full flex items-center justify-center bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white">
                  <X size={14} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-3">
                {cart.map(item => (
                  <div key={item.product.id} className="flex gap-3 p-3 rounded-xl bg-zinc-950/60 border border-zinc-900">
                    <div className="w-12 h-12 rounded-lg flex-shrink-0 flex items-center justify-center overflow-hidden bg-zinc-900">
                      {item.product.imageUrl ? <img src={item.product.imageUrl} alt="" className="w-full h-full object-cover" />
                        : <span className="text-xl">{CATEGORY_ICONS[item.product.category] || '📦'}</span>}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-white truncate">{item.product.name}</p>
                      <p className="text-[10px] text-[#c9a35a] mt-0.5">R$ {Number(item.product.price).toFixed(2)}</p>
                      <div className="flex items-center gap-2 mt-2">
                        <button onClick={() => updateCartQty(item.product.id, -1)} className="w-6 h-6 rounded bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400"><Minus size={10} /></button>
                        <span className="text-xs font-black text-white w-6 text-center">{item.qty}</span>
                        <button onClick={() => updateCartQty(item.product.id, 1)} className="w-6 h-6 rounded bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400"><Plus size={10} /></button>
                      </div>
                    </div>
                    <div className="flex flex-col items-end justify-between">
                      <button onClick={() => removeFromCart(item.product.id)} className="text-zinc-550 hover:text-red-400"><Trash2 size={12} /></button>
                      <span className="text-xs font-black text-white">R$ {(item.qty * Number(item.product.price)).toFixed(0)}</span>
                    </div>
                  </div>
                ))}
              </div>

              {cart.length > 0 && (
                <div className="p-5 border-t border-zinc-900 bg-zinc-950/30">
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Valor Total</span>
                    <span className="text-lg font-black text-white">R$ {cartTotal.toFixed(2)}</span>
                  </div>
                  <button onClick={() => { toast.success('Pedido finalizado via WhatsApp!'); setShowCart(false); setCart([]); }}
                    className="w-full py-3.5 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2"
                    style={{ background: 'linear-gradient(135deg, #c9a35a, #8d6f35)', color: '#08080a' }}>
                    <MessageCircle size={14} /> Finalizar via WhatsApp
                  </button>
                </div>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* ═══ PRODUCT DETAIL MODAL ═══ */}
      <AnimatePresence>
        {selectedProduct && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setSelectedProduct(null)} className="fixed inset-0 z-50 bg-black/85 backdrop-blur-[3px]" />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed inset-4 sm:inset-auto sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:w-full sm:max-w-lg z-50 flex flex-col max-h-[85vh] rounded-3xl overflow-hidden border border-zinc-800 bg-[#111112]"
            >
              <div className="relative h-52 sm:h-60 flex-shrink-0 overflow-hidden bg-zinc-950">
                {selectedProduct.imageUrl ? (
                  <img src={selectedProduct.imageUrl} alt="" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <span className="text-6xl opacity-30">{CATEGORY_ICONS[selectedProduct.category] || '📦'}</span>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#111112] via-transparent to-black/40" />
                <button onClick={() => setSelectedProduct(null)} className="absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center bg-black/60 border border-zinc-800 text-zinc-400 hover:text-white">
                  <X size={14} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                <span className="text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">{selectedProduct.category}</span>
                <h3 className="text-lg font-black text-white uppercase tracking-wide">{selectedProduct.name}</h3>
                <p className="text-2xl font-black text-[#c9a35a]">R$ {Number(selectedProduct.price).toFixed(2)}</p>
                {selectedProduct.description && <p className="text-xs text-zinc-400 leading-relaxed">{selectedProduct.description}</p>}
                
                <div>
                  {selectedProduct.stock > 0 ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400 px-2 py-1 rounded bg-emerald-500/5 border border-emerald-500/10">
                      <CheckCircle size={10} /> Disponível em estoque ({selectedProduct.stock})
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold text-rose-400 px-2 py-1 rounded bg-rose-500/5 border border-rose-500/10">Esgotado</span>
                  )}
                </div>
              </div>

              <div className="p-5 border-t border-zinc-900">
                <button 
                  disabled={selectedProduct.stock <= 0}
                  onClick={() => { addToCart(selectedProduct); setSelectedProduct(null); }}
                  className="w-full py-3 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 disabled:opacity-30"
                  style={{ background: 'linear-gradient(135deg, #c9a35a, #8d6f35)', color: '#08080a' }}
                >
                  <ShoppingCart size={13} /> Adicionar ao Carrinho
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* ═══ AGENDAMENTO MODAL ═══ */}
      {barber && (
        <BookingFlowModal
          isOpen={showBooking}
          onClose={() => { setShowBooking(false); setSelectedService(null); }}
          barberInfo={barber}
          initialServiceId={selectedService?.id}
          themeAccent="#c9a35a"
          themeAccentRgb="201, 163, 90"
        />
      )}

      <AuthPopup
        isOpen={showAuthPopup}
        onClose={() => { setShowAuthPopup(false); setPendingAuthAction(null); }}
        onSuccess={() => { setShowAuthPopup(false); pendingAuthAction?.(); setPendingAuthAction(null); }}
      />

      <MyAppointmentsPanel isOpen={showMyAppointments} onClose={() => setShowMyAppointments(false)} />

      {/* ═══ IMERSIVE BANNER & COVER CAROUSEL ═══ */}
      <div className="relative h-[300px] overflow-hidden">
        {carouselPhotos.length > 0 ? (
          <AnimatePresence mode="wait">
            <motion.img key={carouselIdx} src={carouselPhotos[carouselIdx]?.url} alt=""
              initial={{ opacity: 0, scale: 1.03 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
              transition={{ duration: 0.8 }}
              className="absolute inset-0 w-full h-full object-cover"
              style={{ filter: 'brightness(0.35) saturate(1.1)' }} />
          </AnimatePresence>
        ) : barber.bannerUrl ? (
          <img src={barber.bannerUrl} alt="" className="absolute inset-0 w-full h-full object-cover" style={{ filter: 'brightness(0.3)' }} />
        ) : (
          <div className="absolute inset-0" style={{ background: 'linear-gradient(135deg, #101014 0%, #08080a 100%)' }} />
        )}

        {/* Back and heart overlay */}
        <div className="absolute top-6 left-6 right-6 z-30 flex items-center justify-between">
          <button onClick={() => navigate(-1)} className="w-9 h-9 rounded-xl flex items-center justify-center bg-black/60 backdrop-blur-md border border-white/10 text-white hover:bg-black/80">
            <ChevronLeft size={18} />
          </button>
          <div className="flex items-center gap-2">
            <button onClick={() => requireAuth(() => setShowMyAppointments(true))} title="Meus Agendamentos" className="w-9 h-9 rounded-xl flex items-center justify-center bg-black/60 backdrop-blur-md border border-white/10 text-white hover:bg-black/80">
              <Calendar size={16} />
            </button>
            <button onClick={() => setIsLiked(!isLiked)} className="w-9 h-9 rounded-xl flex items-center justify-center bg-black/60 backdrop-blur-md border border-white/10 hover:bg-black/80">
              <Heart size={16} className={`transition-colors ${isLiked ? 'fill-rose-500 text-rose-500' : 'text-white'}`} />
            </button>
          </div>
        </div>

        {/* Gradient Bottom Fade */}
        <div className="absolute bottom-0 left-0 right-0 h-32 z-10 bg-gradient-to-t from-[#08080a] to-transparent" />

        {/* Carousel Indicators */}
        {carouselPhotos.length > 1 && (
          <div className="absolute bottom-6 left-6 z-20 flex gap-1">
            {carouselPhotos.map((_, i) => (
              <button key={i} onClick={() => setCarouselIdx(i)} className="rounded-full transition-all"
                style={{ 
                  width: i === carouselIdx ? 16 : 5, 
                  height: 5,
                  background: i === carouselIdx ? '#c9a35a' : 'rgba(255,255,255,0.3)' 
                }} 
              />
            ))}
          </div>
        )}
      </div>

      {/* ═══ MAIN LAYOUT: SPLIT COLUMN GRID ═══ */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 relative z-25 -mt-16">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          
          {/* COLUNA ESQUERDA: Serviços, Loja & Portfólio (65% width) */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* SERVIÇOS DO SALÃO */}
            <div className="rounded-3xl p-6 border shadow-xl backdrop-blur-md" 
              style={{ background: 'rgba(15, 15, 15, 0.65)', borderColor: 'rgba(255, 255, 255, 0.08)' }}>
              
              <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
                <div className="flex items-center gap-2">
                  <Scissors size={15} className="text-[#c9a35a]" />
                  <h2 className="text-sm font-black uppercase tracking-wider text-white">Nossos Serviços</h2>
                </div>
                
                {/* Category Selector Tabs */}
                <div className="flex gap-1 overflow-x-auto pb-1 max-w-full" style={{ scrollbarWidth: 'none' }}>
                  {serviceCategories.map(cat => (
                    <button
                      key={cat}
                      onClick={() => setActiveCategory(cat)}
                      className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all ${activeCategory === cat ? 'bg-[#c9a35a] text-[#08080a]' : 'bg-zinc-900/60 text-zinc-400 hover:text-white border-none'}`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {filteredServices.length === 0 ? (
                <p className="text-xs text-zinc-500 text-center py-8">Nenhum serviço nesta categoria no momento.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredServices.map((s: any) => {
                    const offer = upsellByServiceId.get(s.id);
                    return (
                    <div
                      key={s.id}
                      onClick={() => requireAuth(() => { setSelectedService(s); setShowBooking(true); })}
                      className="rounded-2xl border p-4 bg-zinc-950/40 hover:bg-zinc-950/80 hover:border-zinc-800 transition-all duration-300 flex justify-between items-center group cursor-pointer"
                      style={{ borderColor: offer ? 'rgba(201,163,90,0.3)' : 'rgba(255, 255, 255, 0.05)' }}
                    >
                      <div className="min-w-0 pr-2">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-sm flex-shrink-0">{getServiceIcon(s.name)}</span>
                          <h4 className="text-xs font-black text-white uppercase tracking-wider truncate">{s.name}</h4>
                          {offer && (
                            <span className="inline-flex items-center gap-1 text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full flex-shrink-0"
                              style={{ background: 'rgba(201,163,90,0.15)', color: '#c9a35a', border: '1px solid rgba(201,163,90,0.4)' }}>
                              <Tag size={8} /> -{offer.discountPercent}%
                            </span>
                          )}
                        </div>
                        {s.description && <p className="text-[10px] text-zinc-500 line-clamp-2 leading-relaxed mb-2">{s.description}</p>}
                        <span className="text-[9px] font-bold text-zinc-500 flex items-center gap-1">
                          <Clock size={9} /> {s.durationMinutes} minutos
                        </span>
                      </div>
                      <div className="text-right flex-shrink-0 pl-2">
                        {offer ? (
                          <>
                            <p className="text-[10px] text-zinc-500 line-through leading-none">R$ {offer.originalPrice.toFixed(0)}</p>
                            <p className="text-sm font-black text-white">R$ {offer.finalPrice.toFixed(0)}</p>
                          </>
                        ) : (
                          <p className="text-sm font-black text-white">R$ {s.price.toFixed(0)}</p>
                        )}
                        <span className="text-[8px] font-black uppercase tracking-widest text-[#c9a35a] group-hover:underline mt-1 block">Agendar</span>
                      </div>
                    </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* CUPONS DA BARBEARIA */}
            {barberCoupons.length > 0 && (
              <div className="rounded-3xl p-6 border shadow-xl backdrop-blur-md"
                style={{ background: 'rgba(15, 15, 15, 0.65)', borderColor: 'rgba(255, 255, 255, 0.08)' }}>

                <div className="flex items-center justify-between mb-5">
                  <div className="flex items-center gap-2">
                    <Ticket size={15} className="text-[#c9a35a]" />
                    <h2 className="text-sm font-black uppercase tracking-wider text-white">Cupons</h2>
                  </div>
                  <button
                    onClick={handleGenerateCoupon}
                    disabled={generateMutation.isPending}
                    className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-[#c9a35a] hover:underline disabled:opacity-50"
                  >
                    {generateMutation.isPending ? <Loader2 size={11} className="animate-spin" /> : <Gift size={11} />} Cupom surpresa
                  </button>
                </div>

                {myApplicableCoupons.length > 0 && (
                  <div className="mb-4">
                    <CouponTicket uc={myApplicableCoupons[0]} />
                  </div>
                )}

                <div className="space-y-2">
                  {barberCoupons.map(c => {
                    const redeemed = redeemedCouponIds.has(c.id);
                    const discountLabel = c.discountType === 0 ? `${c.discountValue.toFixed(0)}% OFF`
                      : c.discountType === 2 ? 'Serviço grátis'
                      : `R$ ${c.discountValue.toFixed(2)} OFF`;
                    return (
                      <div key={c.id} className="flex items-center gap-3 rounded-xl p-3" style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.05)' }}>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-xs font-bold text-white truncate">{c.title}</p>
                            <span className="text-[8px] font-black px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 flex-shrink-0">{discountLabel}</span>
                          </div>
                          {c.description && <p className="text-[10px] text-zinc-500 truncate mt-0.5">{c.description}</p>}
                        </div>
                        {!user ? (
                          <button onClick={() => navigate('/login')} className="flex-shrink-0 text-[9px] font-black uppercase tracking-widest px-3 py-1.5 rounded-lg border border-zinc-800 text-zinc-400">Entrar</button>
                        ) : redeemed ? (
                          <span className="flex-shrink-0 text-[9px] font-black uppercase tracking-widest px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">Resgatado</span>
                        ) : (
                          <button
                            onClick={() => redeemMutation.mutate(c.id)}
                            disabled={redeemMutation.isPending}
                            className="flex-shrink-0 text-[9px] font-black uppercase tracking-widest px-3 py-1.5 rounded-lg disabled:opacity-50"
                            style={{ background: '#c9a35a', color: '#08080a' }}
                          >
                            Resgatar
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* LOJA DE PRODUTOS */}
            {products.length > 0 && (
              <div className="rounded-3xl p-6 border shadow-xl backdrop-blur-md" 
                style={{ background: 'rgba(15, 15, 15, 0.65)', borderColor: 'rgba(255, 255, 255, 0.08)' }}>
                
                <div className="flex items-center justify-between mb-5">
                  <div className="flex items-center gap-2">
                    <ShoppingBag size={15} className="text-[#c9a35a]" />
                    <h2 className="text-sm font-black uppercase tracking-wider text-white">Loja da Barbearia</h2>
                  </div>
                  <span className="text-[9px] font-bold text-zinc-500 uppercase tracking-wider">{products.length} itens</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {products.map((p: any) => (
                    <div 
                      key={p.id} 
                      onClick={() => setSelectedProduct(p)}
                      className="rounded-2xl border bg-zinc-950/40 hover:bg-zinc-950/80 transition-all duration-300 overflow-hidden cursor-pointer group flex flex-col justify-between"
                      style={{ borderColor: 'rgba(255, 255, 255, 0.05)' }}
                    >
                      <div className="aspect-square w-full relative overflow-hidden bg-zinc-900">
                        {p.imageUrl ? (
                          <img src={p.imageUrl} alt="" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-4xl opacity-30">
                            {CATEGORY_ICONS[p.category] || '📦'}
                          </div>
                        )}
                        {p.isFeatured && (
                          <span className="absolute top-2 left-2 z-10 text-[7px] font-black uppercase tracking-widest px-2 py-0.5 rounded bg-[#c9a35a] text-[#08080a]">Destaque</span>
                        )}
                      </div>
                      <div className="p-3 space-y-1">
                        <span className="text-[7px] font-black text-zinc-550 uppercase tracking-widest">{p.category}</span>
                        <h5 className="text-[11px] font-bold text-white truncate">{p.name}</h5>
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-xs font-black text-[#c9a35a]">R$ {Number(p.price).toFixed(0)}</span>
                          <button 
                            onClick={(e) => { e.stopPropagation(); addToCart(p); }}
                            className="w-6 h-6 rounded bg-[#c9a35a]/10 hover:bg-[#c9a35a] text-[#c9a35a] hover:text-[#08080a] flex items-center justify-center transition-all"
                          >
                            <Plus size={12} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* PORTFÓLIO & GALERIA */}
            {carouselPhotos.length > 0 && (
              <div className="rounded-3xl p-6 border shadow-xl backdrop-blur-md" 
                style={{ background: 'rgba(15, 15, 15, 0.65)', borderColor: 'rgba(255, 255, 255, 0.08)' }}>
                
                <div className="flex items-center gap-2 mb-4">
                  <ImageIcon size={15} className="text-[#c9a35a]" />
                  <h2 className="text-sm font-black uppercase tracking-wider text-white">Nosso Trabalho</h2>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {carouselPhotos.map((photo: any, i: number) => (
                    <div 
                      key={photo.id}
                      className="relative rounded-2xl overflow-hidden aspect-square border border-white/5 bg-zinc-950 group cursor-pointer"
                    >
                      <img src={photo.url} alt="" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end p-3">
                        <span className="text-[8px] font-bold text-white uppercase tracking-widest truncate">{photo.description || 'Corte Masculino'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* COLUNA DIREITA: Sticky Profile & Action Hub Sidebar (35% width) */}
          <div className="space-y-6 lg:sticky lg:top-24">
            
            {/* PROFILE CARD */}
            <div className="rounded-3xl p-6 border shadow-2xl backdrop-blur-md flex flex-col justify-between" 
              style={{ background: 'rgba(15, 15, 15, 0.75)', borderColor: 'rgba(255, 255, 255, 0.08)' }}>
              
              <div className="text-center pb-5 border-b border-zinc-900">
                <h1 className="text-xl font-black text-white tracking-tight uppercase" style={{ fontFamily: 'var(--font-display)' }}>
                  {barber.shopName}
                </h1>
                
                <div className="flex items-center justify-center gap-1.5 mt-2">
                  <div className="flex gap-0.5">
                    {Array.from({ length: 5 }).map((_, j) => (
                      <Star key={j} size={11} fill={j < Math.round(barber.averageRating) ? '#c9a35a' : 'transparent'}
                        style={{ color: j < Math.round(barber.averageRating) ? '#c9a35a' : 'rgba(255,255,255,0.1)' }} />
                    ))}
                  </div>
                  <span className="text-[10px] font-bold text-[#c9a35a]">({barber.averageRating.toFixed(1)})</span>
                </div>

                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[8px] font-black uppercase tracking-wider mt-4">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                  Salão Aberto
                </div>
              </div>

              <div className="py-5 space-y-3.5 text-xs">
                {barber.address && (
                  <div className="flex items-start gap-3">
                    <MapPin size={14} className="text-zinc-555 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="font-bold text-white uppercase text-[9px] tracking-wider">Endereço</p>
                      <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">{barber.address}, {barber.neighborhood}, {barber.city}</p>
                    </div>
                  </div>
                )}
                <div className="flex items-start gap-3">
                  <Clock size={14} className="text-zinc-555 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="font-bold text-white uppercase text-[9px] tracking-wider">Funcionamento</p>
                    <p className="text-[11px] text-zinc-400 mt-0.5">Segunda a Sábado · 09:00 às 20:00</p>
                  </div>
                </div>
              </div>

              <div className="space-y-2 mt-2">
                <button 
                  onClick={() => requireAuth(() => setShowBooking(true))}
                  className="w-full py-3.5 rounded-2xl text-xs font-black uppercase tracking-widest text-center shadow-lg transition-all"
                  style={{ background: 'linear-gradient(135deg, #c9a35a, #8d6f35)', color: '#08080a' }}
                >
                  Agendar Novo Horário
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button 
                    onClick={handleWhatsApp}
                    className="py-3 rounded-xl border border-zinc-800 bg-zinc-900/60 hover:bg-zinc-800 text-zinc-300 text-[10px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all"
                  >
                    <Phone size={12} /> WhatsApp
                  </button>
                  <button 
                    onClick={openMaps}
                    className="py-3 rounded-xl border border-zinc-800 bg-zinc-900/60 hover:bg-zinc-800 text-zinc-300 text-[10px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all"
                  >
                    <Navigation size={12} /> Rota Maps
                  </button>
                </div>
              </div>
            </div>

            {/* LOCALIZAÇÃO — mapa + distância + Waze */}
            {barberLat && barberLng && (
              <div className="rounded-3xl p-6 border shadow-xl backdrop-blur-md"
                style={{ background: 'rgba(15, 15, 15, 0.65)', borderColor: 'rgba(255, 255, 255, 0.08)' }}>
                <div className="flex items-center gap-2 mb-4">
                  <MapPin size={14} className="text-[#c9a35a]" />
                  <h3 className="text-xs font-black uppercase tracking-widest text-white">Localização</h3>
                </div>
                <div
                  onClick={openMaps}
                  className="rounded-2xl overflow-hidden cursor-pointer relative mb-3"
                  style={{ height: 140, border: '1px solid rgba(255,255,255,0.06)' }}
                  title="Abrir no Google Maps"
                >
                  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
                  <div id="barber-profile-map" className="w-full h-full pointer-events-none">
                    {!mapReady && (
                      <div className="w-full h-full flex items-center justify-center bg-zinc-950">
                        <MapPin size={18} className="text-zinc-700" />
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={(e) => { e.stopPropagation(); handleUseMyLocation(); }}
                    disabled={locatingUser}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-zinc-800 bg-zinc-900/60 hover:bg-zinc-800 text-zinc-300 text-[10px] font-black uppercase tracking-wider transition-all disabled:opacity-50"
                  >
                    {locatingUser ? <Loader2 size={11} className="animate-spin" /> : <Crosshair size={11} />}
                    {distanceKm != null ? `${distanceKm.toFixed(1)} km` : 'Minha localização'}
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); handleOpenWaze(); }}
                    className="py-2.5 px-4 rounded-xl border border-zinc-800 bg-zinc-900/60 hover:bg-zinc-800 text-zinc-300 text-[10px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all"
                  >
                    <Navigation size={11} /> Waze
                  </button>
                </div>
              </div>
            )}

            {barber?.fidelixUrl && <FidelixCard fidelixUrl={barber.fidelixUrl} accent="#c9a35a" />}

            {/* AVALIAÇÕES RESUMO & TESTEMUNHOS */}
            <div className="rounded-3xl p-6 border shadow-xl backdrop-blur-md" 
              style={{ background: 'rgba(15, 15, 15, 0.65)', borderColor: 'rgba(255, 255, 255, 0.08)' }}>
              
              <div className="flex items-center justify-between mb-4 border-b border-zinc-900 pb-3">
                <div className="flex items-center gap-2">
                  <Star size={14} className="text-[#c9a35a]" />
                  <h3 className="text-xs font-black uppercase tracking-widest text-white">Avaliações</h3>
                </div>
                <button onClick={openGoogleReview} className="text-[8px] font-black uppercase tracking-widest text-[#c9a35a] hover:underline">Avaliar no Google</button>
              </div>

              {reviewableAppointment && (
                <div className="mb-4 p-3.5 rounded-2xl bg-zinc-950/40 border border-zinc-900/60">
                  <p className="text-[10px] font-bold text-white uppercase tracking-wider mb-2">Como foi seu atendimento?</p>
                  <div className="flex gap-1 mb-2.5">
                    {Array.from({ length: 5 }).map((_, j) => (
                      <button key={j} onClick={() => setNewReviewRating(j + 1)}>
                        <Star size={18} fill={j < newReviewRating ? '#c9a35a' : 'transparent'}
                          style={{ color: j < newReviewRating ? '#c9a35a' : 'rgba(255,255,255,0.15)' }} />
                      </button>
                    ))}
                  </div>
                  <textarea
                    value={newReviewComment}
                    onChange={e => setNewReviewComment(e.target.value)}
                    placeholder="Conte como foi (opcional)..."
                    rows={2}
                    className="w-full rounded-xl px-3 py-2 text-[11px] outline-none resize-none mb-2.5 bg-black/30 border border-zinc-800 text-white placeholder:text-zinc-600"
                  />
                  <button
                    onClick={() => createReviewMutation.mutate()}
                    disabled={newReviewRating === 0 || createReviewMutation.isPending}
                    className="w-full py-2 rounded-xl text-[10px] font-black uppercase tracking-wider disabled:opacity-40"
                    style={{ background: 'linear-gradient(135deg, #c9a35a, #8d6f35)', color: '#08080a' }}
                  >
                    {createReviewMutation.isPending ? 'Enviando...' : 'Enviar avaliação'}
                  </button>
                </div>
              )}

              {/* Avaliação Recente Slider */}
              {reviews?.length ? (
                <div className="space-y-3">
                  {reviews.slice(0, 2).map((r: any) => (
                    <div key={r.id} className="p-3.5 rounded-2xl bg-zinc-950/40 border border-zinc-900/60 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-white">{r.clientName}</span>
                        <div className="flex gap-0.5">
                          {Array.from({ length: 5 }).map((_, j) => (
                            <Star key={j} size={9} fill={j < r.rating ? '#c9a35a' : 'transparent'}
                              style={{ color: j < r.rating ? '#c9a35a' : 'rgba(255,255,255,0.05)' }} />
                          ))}
                        </div>
                      </div>
                      {r.comment && <p className="text-[11px] text-zinc-400 leading-normal italic">"{r.comment}"</p>}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-zinc-550 text-center py-6">Sem avaliações ainda.</p>
              )}
            </div>

          </div>

        </div>
      </div>
    </div>
  );
}