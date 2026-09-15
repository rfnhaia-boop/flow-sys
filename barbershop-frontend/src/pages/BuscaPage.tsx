import { useState, useRef, useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Scissors, MapPin, Star, SlidersHorizontal, X, ChevronDown, CheckCircle2, LocateFixed, Loader2 } from 'lucide-react';
import { barbersApi, postsApi, promotionsApi } from '../api/services';
import { BarberCard } from '../components/ui/BarberCard';
import { PostCard } from '../components/ui/PostCard';
import { useUserLocation } from '../hooks/useUserLocation';
import toast from 'react-hot-toast';

type Tab = 'barbers' | 'feed';

const SUGGESTIONS = [
  'São Paulo', 'Rio de Janeiro', 'Belo Horizonte', 'Centro', 'Vila Madalena',
  'Degradê', 'Barba', 'Corte + Barba', 'Coloração', 'Navalhado',
];

const PROMO_BANNERS = [
  {
    id: 1,
    image: 'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?auto=format&fit=crop&q=80&w=800',
    title: 'Semana do Degradê',
    subtitle: 'Até 20% OFF nas melhores barbearias',
    color: 'from-blue-600/80 to-cyan-500/80'
  },
  {
    id: 2,
    image: 'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&q=80&w=800',
    title: 'Fechando o mês?',
    subtitle: 'Tenha descontos exclusivos nos pacotes',
    color: 'from-emerald-600/80 to-green-500/80'
  },
  {
    id: 3,
    image: '/flow_premium_products.png',
    title: 'Produtos Premium',
    subtitle: 'A linha exclusiva para cuidados em casa',
    color: 'from-rose-600/80 to-red-500/80'
  }
];

const CATEGORIES = [
  { name: 'Cabelo', icon: '✂️', keywords: ['corte', 'cabelo', 'degradê', 'degrade', 'fade', 'social', 'navalhado', 'tesoura'] },
  { name: 'Barba', icon: '🧔', keywords: ['barba', 'bigode', 'navalha', 'alinhamento'] },
  { name: 'Sobrancelha', icon: '📐', keywords: ['sobrancelha', 'design'] },
  { name: 'Química', icon: '🧪', keywords: ['química', 'quimica', 'coloração', 'coloracao', 'luzes', 'tintura', 'alisamento', 'selagem'] },
  { name: 'Platinado', icon: '❄️', keywords: ['platinado', 'platinar', 'descoloração', 'descoloracao', 'loiro'] },
  { name: 'Infantil', icon: '👦', keywords: ['infantil', 'criança', 'kids', 'children'] },
  { name: 'Relaxamento', icon: '💆', keywords: ['relaxamento', 'massagem', 'spa', 'hidratação', 'tratamento'] },
];

const BOTTOM_BANNERS = [
  {
    id: 1,
    image: 'https://images.unsplash.com/photo-1621605815971-fbc98d665033?auto=format&fit=crop&q=80&w=1200',
    title: 'Clube',
    highlight: 'VIP',
    subtitle: 'Flow',
    description: 'Cortes, barba e produtos com descontos exclusivos nas melhores barbearias. Assine e vire VIP.',
    buttonText: 'Conhecer Planos',
    buttonColor: 'hover:bg-yellow-400 hover:text-black',
    highlightGradient: 'from-yellow-400 to-amber-600',
  },
  {
    id: 2,
    image: 'https://images.unsplash.com/photo-1593702275687-f8b402bf1fb5?auto=format&fit=crop&q=80&w=1200',
    title: 'Linha',
    highlight: 'Pro',
    subtitle: 'Cosmetics',
    description: 'Os melhores produtos para barba e cabelo, selecionados por especialistas.',
    buttonText: 'Comprar Agora',
    buttonColor: 'hover:bg-blue-400 hover:text-black',
    highlightGradient: 'from-blue-400 to-cyan-500',
  },
  {
    id: 3,
    image: 'https://images.unsplash.com/photo-1532710093739-9470ac1d4d5b?auto=format&fit=crop&q=80&w=1200',
    title: 'Gift',
    highlight: 'Cards',
    subtitle: 'Exclusivos',
    description: 'O presente perfeito para quem não abre mão do estilo. Cartões presente personalizáveis.',
    buttonText: 'Garantir Gift Card',
    buttonColor: 'hover:bg-rose-400 hover:text-white',
    highlightGradient: 'from-rose-400 to-pink-600',
  }
];

export function BuscaPage() {
  const PAGE_SIZE = 12;
  const [tab, setTab] = useState<Tab>('barbers');
  const [inputValue, setInputValue] = useState('');
  const [query, setQuery] = useState('');
  const [minRating, setMinRating] = useState(0);
  const [page, setPage] = useState(1);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [activePromotion, setActivePromotion] = useState<string | null>(null);
  const [promoBarberIds, setPromoBarberIds] = useState<string[] | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isCompact, setIsCompact] = useState(false);
  const [currentBottomBanner, setCurrentBottomBanner] = useState(0);
  const { location: userLocation, loading: locLoading, error: locError, requestLocation, clearLocation } = useUserLocation();

  // Auto-play bottom banners
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentBottomBanner(prev => (prev + 1) % BOTTOM_BANNERS.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const handleScroll = () => {
    if (scrollRef.current && !isCompact) {
      if (scrollRef.current.scrollTop > 50) {
        setIsCompact(true);
      }
    }
  };

  // Fecha sugestões ao clicar fora
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        suggestionsRef.current && !suggestionsRef.current.contains(e.target as Node) &&
        inputRef.current && !inputRef.current.contains(e.target as Node)
      ) setShowSuggestions(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const filteredSuggestions = SUGGESTIONS.filter(s =>
    inputValue.length > 0 && s.toLowerCase().includes(inputValue.toLowerCase())
  );

  const handleSearch = (value?: string) => {
    const term = value ?? inputValue;
    setQuery(term);
    setPage(1);
    setShowSuggestions(false);
  };

  const handleClear = () => {
    setInputValue('');
    setQuery('');
    inputRef.current?.focus();
  };

  const { data: promotions } = useQuery({
    queryKey: ['promotions'],
    queryFn: () => promotionsApi.getActive(),
  });

  const handlePromoClick = async (promoId: string) => {
    if (activePromotion === promoId) {
      setActivePromotion(null);
      setPromoBarberIds(null);
      return;
    }
    setActivePromotion(promoId);
    try {
      const barbers = await promotionsApi.getBarbers(promoId);
      setPromoBarberIds(barbers.map((b: any) => b.id));
    } catch {
      setPromoBarberIds([]);
    }
  };

  const { data: rawBarbers, isLoading: loadingBarbers } = useQuery({
    queryKey: ['barbers', query, minRating, page, userLocation?.lat, userLocation?.lng],
    queryFn: () => barbersApi.search({
      q: query || undefined,
      minRating: minRating || undefined,
      page,
      pageSize: PAGE_SIZE,
      lat: userLocation?.lat,
      lng: userLocation?.lng,
    }),
  });

  const barbers = useMemo(() => {
    if (!rawBarbers || rawBarbers.length === 0) {
      return [
        { id: '1', shopName: 'Flow Premium Barber', barberName: 'Carlos Silva', averageRating: 4.9, totalReviews: 124, minPrice: 45, profilePhotoUrl: 'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&q=80&w=200', city: 'Jundiaí', neighborhood: 'Anhangabaú' },
        { id: '2', shopName: 'Barbearia Don Diego', barberName: 'Diego Rodrigues', averageRating: 4.8, totalReviews: 98, minPrice: 40, profilePhotoUrl: 'https://images.unsplash.com/photo-1534751516642-a131ffd103fd?auto=format&fit=crop&q=80&w=200', city: 'Jundiaí', neighborhood: 'Vila Arens' },
        { id: '3', shopName: 'Studio V27', barberName: 'Marcus Vini', averageRating: 4.7, totalReviews: 84, minPrice: 50, profilePhotoUrl: 'https://images.unsplash.com/photo-1517832606299-7ae9b720a186?auto=format&fit=crop&q=80&w=200', city: 'Jundiaí', neighborhood: 'Centro' },
        { id: '4', shopName: 'Corte Perfeito', barberName: 'Lucas Lima', averageRating: 4.6, totalReviews: 62, minPrice: 35, profilePhotoUrl: 'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?auto=format&fit=crop&q=80&w=200', city: 'Jundiaí', neighborhood: 'Jardim Samambaia' }
      ];
    }
    return rawBarbers;
  }, [rawBarbers]);

  const processedBarbers = useMemo(() => {
    if (!barbers) return [];

    let filtered = barbers;

    if (activePromotion && promoBarberIds) {
      filtered = filtered.filter(b => promoBarberIds.includes(b.id));
    }

    if (activeCategory) {
      const cat = CATEGORIES.find(c => c.name === activeCategory);
      if (cat) {
        filtered = filtered.filter(b => {
          const specs = (b.specialties || '').toLowerCase();
          const name = (b.shopName || '').toLowerCase();
          return cat.keywords.some(kw => specs.includes(kw) || name.includes(kw));
        });
      }
    }

    return filtered;
  }, [barbers, activeCategory, activePromotion, promoBarberIds]);

  const hasMore = (barbers?.length ?? 0) === PAGE_SIZE;

  const { data: posts, isLoading: loadingPosts } = useQuery({
    queryKey: ['feed'],
    queryFn: () => postsApi.getFeed(),
    enabled: tab === 'feed',
  });

  const hasQuery = query.trim().length > 0;

  return (
    <div className="h-[calc(100vh-64px)] w-full flex flex-col overflow-hidden relative">
      <div className="px-4 py-3 bg-zinc-950/80 backdrop-blur-xl border-b border-zinc-900 sticky top-0 z-50 flex items-center justify-between gap-3">
        <button
          onClick={() => (userLocation ? clearLocation() : requestLocation())}
          disabled={locLoading}
          className="flex items-center gap-2 max-w-[70%] disabled:opacity-60"
        >
          <div className="w-8 h-8 rounded-full bg-zinc-900 flex items-center justify-center shrink-0">
            {locLoading ? (
              <Loader2 size={16} className="text-[#00D5FF] animate-spin" />
            ) : (
              <MapPin size={16} className={userLocation ? 'text-[#00D5FF]' : 'text-zinc-400'} />
            )}
          </div>
          <div className="text-left truncate">
            <p className="text-[10px] text-zinc-500 uppercase tracking-wider font-bold">Buscando perto de</p>
            <div className="flex items-center gap-1 text-sm font-semibold text-zinc-200">
              <span className="truncate">
                {locLoading ? 'Localizando...' : (userLocation?.label || 'Informar localização')}
              </span>
              {!locLoading && <ChevronDown size={14} className="text-zinc-500 shrink-0" />}
            </div>
          </div>
        </button>
        {!userLocation && !locLoading && (
          <button
            onClick={requestLocation}
            className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest px-3 py-2 rounded-full shrink-0"
            style={{ color: '#00D5FF', border: '1px solid rgba(0,213,255,0.3)', background: 'rgba(0,213,255,0.1)' }}
          >
            <LocateFixed size={13} /> Usar minha localização
          </button>
        )}
      </div>
      {locError && (
        <div className="px-4 py-2 text-xs text-center bg-red-500/10 text-red-300 border-b border-red-500/20">
          {locError}
        </div>
      )}

      <div 
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto overflow-x-hidden relative scrollbar-hide pb-24"
      >
        <motion.div
          layout
          className={`w-full shrink-0 z-20 transition-colors duration-500 ${isCompact ? 'bg-[#0c0b09]/95 backdrop-blur-xl border-b border-white/10 pt-4 pb-4 px-6' : 'pt-16 pb-14 px-4 relative overflow-hidden hero-on-photo'}`}
          style={!isCompact ? { background: 'rgba(12,11,9,0.65)' } : undefined}
        >
          <div className={`max-w-7xl mx-auto flex ${isCompact ? 'flex-row items-center justify-between gap-6' : 'flex-col items-center'} w-full transition-all duration-500`}>
            
            <motion.div layout className={isCompact ? 'flex-shrink-0' : 'text-center'}>
              {!isCompact && (
                <motion.div layout className="ornament justify-center mb-5" style={{ maxWidth: 180, margin: '0 auto 20px' }}>
                  <div className="line" />
                <Scissors size={13} style={{ color: '#00D5FF', flexShrink: 0 }} />
                <div className="line" />
              </motion.div>
            )}

            <motion.h1
              layout
              className={`${isCompact ? 'text-2xl md:text-3xl' : 'text-5xl md:text-7xl mb-4'} font-extrabold tracking-tighter text-white drop-shadow-2xl`}
              style={!isCompact ? { textShadow: '0 4px 24px rgba(0,0,0,0.8)' } : { textShadow: '0 2px 10px rgba(0,0,0,0.5)' }}
            >
              A arte do{!isCompact && <br />} <span className="text-[#00D5FF]">corte perfeito</span>
            </motion.h1>

            {!isCompact && (
              <motion.p layout className="text-xs md:text-sm font-semibold uppercase tracking-[0.25em] mb-12 text-white/80 drop-shadow-md">
                Reserve com excelência
              </motion.p>
            )}
          </motion.div>

          <motion.div layout className={`relative w-full ${isCompact ? 'max-w-md' : 'max-w-3xl mx-auto'}`}>
            <div
              className={`flex items-center gap-3 px-3 transition-all bg-white/10 backdrop-blur-2xl border border-white/20 shadow-2xl ${showSuggestions && filteredSuggestions.length > 0 ? 'rounded-t-3xl' : 'rounded-3xl'} ${isCompact ? 'py-1' : 'py-3'}`}
              style={!isCompact ? { boxShadow: '0 24px 64px rgba(0,0,0,0.5), inset 0 1px 1px rgba(255,255,255,0.2)' } : undefined}
            >
              <div className="pl-4">
                <Search className={isCompact ? "w-4 h-4 text-white/70" : "w-5 h-5 text-white/70"} />
              </div>
              <input
                ref={inputRef}
                value={inputValue}
                onChange={e => { setInputValue(e.target.value); setShowSuggestions(true); }}
                onKeyDown={e => { if (e.key === 'Enter') handleSearch(); if (e.key === 'Escape') setShowSuggestions(false); }}
                onFocus={() => setShowSuggestions(true)}
                placeholder="Buscar barbearia..."
                className={`flex-1 !bg-transparent !border-none focus:!border-none focus:!shadow-none focus:!outline-none outline-none text-white placeholder-white/60 font-medium ${isCompact ? 'h-10 text-sm' : 'h-12 text-base'}`}
              />
              {inputValue && (
                <button onClick={handleClear} className="text-white/60 hover:text-white transition-colors px-2">
                  <X size={isCompact ? 14 : 18} />
                </button>
              )}
              <button
                onClick={() => handleSearch()}
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const x = e.clientX - rect.left;
                  const y = e.clientY - rect.top;
                  e.currentTarget.style.setProperty('--mouse-x', `${x}px`);
                  e.currentTarget.style.setProperty('--mouse-y', `${y}px`);
                }}
                className={`relative overflow-hidden font-bold transition-all uppercase tracking-widest hover:scale-[1.02] active:scale-95 bg-white/5 border border-white/20 text-white flex-shrink-0 group backdrop-blur-md ${isCompact ? 'text-xs px-5 h-10 rounded-xl' : 'text-sm px-8 h-12 rounded-2xl'}`}
              >
                <div
                  className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                  style={{ background: 'radial-gradient(circle at var(--mouse-x, 50%) var(--mouse-y, 50%), rgba(0, 213, 255, 0.4) 0%, transparent 60%)' }}
                />
                <div className="pointer-events-none absolute inset-0 opacity-20 group-hover:opacity-40 transition-opacity duration-300" style={{ background: 'linear-gradient(45deg, transparent, rgba(255,255,255,0.4), transparent)', backgroundSize: '200% 200%', animation: 'shimmer 3s linear infinite' }} />
                
                <span className="relative z-10">Buscar</span>
              </button>
            </div>

            {showSuggestions && filteredSuggestions.length > 0 && (
              <div
                ref={suggestionsRef}
                className="absolute w-full rounded-b-3xl z-50 overflow-hidden bg-white/10 backdrop-blur-2xl border-l border-r border-b border-white/20 shadow-2xl"
              >
                {filteredSuggestions.map(s => (
                  <button
                    key={s}
                    onClick={() => { setInputValue(s); handleSearch(s); }}
                    className={`w-full flex items-center gap-4 px-6 text-left transition-colors border-t border-white/10 hover:bg-white/10 group ${isCompact ? 'py-3' : 'py-4'}`}
                  >
                    <Search size={isCompact ? 14 : 16} className="text-white/40 group-hover:text-[#00D5FF] transition-colors" />
                    <span className={`${isCompact ? 'text-sm' : 'text-base'} text-white/80 group-hover:text-white transition-colors font-medium`}>{s}</span>
                  </button>
                ))}
              </div>
            )}
          </motion.div>
        </div>

        {!isCompact && (
          <motion.div layout className="flex flex-wrap justify-center gap-3 mt-8 max-w-7xl mx-auto">
            {['Degradê', 'Barba', 'Centro', 'Corte + Barba', 'Navalhado'].map(tag => (
              <button
                key={tag}
                onClick={() => { setInputValue(tag); handleSearch(tag); }}
                className="text-xs font-semibold px-5 py-2 rounded-full transition-all bg-white/5 border border-white/10 text-white/80 hover:bg-white/15 hover:border-white/30 hover:text-white hover:-translate-y-0.5 backdrop-blur-md"
              >
                {tag}
              </button>
            ))}
          </motion.div>
        )}
      </motion.div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6">

        {!hasQuery && tab === 'barbers' && (
          <div className="mb-10 animate-fade-in">
            <div className="flex gap-4 overflow-x-auto py-4 px-4 -mx-4 snap-x snap-mandatory">
              {(promotions && promotions.length > 0 ? promotions : PROMO_BANNERS.map(b => ({ id: b.id, title: b.title, subtitle: b.subtitle, imageUrl: b.image, colorGradient: b.color }))).map((banner: any) => {
                const isActive = activePromotion === banner.id;
                return (
                  <div
                    key={banner.id}
                    onClick={() => typeof banner.id === 'string' && handlePromoClick(banner.id)}
                    className={`min-w-[85vw] sm:min-w-[450px] md:min-w-[400px] lg:min-w-0 lg:flex-1 lg:basis-1/3 h-40 rounded-3xl relative overflow-hidden group snap-center shrink-0 cursor-pointer shadow-lg transition-all duration-300 ${isActive ? 'ring-2 ring-[#00D5FF] scale-[1.02]' : ''}`}
                  >
                    <img src={banner.imageUrl || banner.image} alt={banner.title} className="absolute inset-0 w-full h-full object-cover" />
                    <div className={`absolute inset-0 bg-gradient-to-r ${banner.colorGradient || banner.color} mix-blend-multiply`} />
                    <div className="absolute inset-0 p-6 flex flex-col justify-end">
                      <h3 className="text-xl font-bold text-white mb-1">{banner.title}</h3>
                      {banner.subtitle && <p className="text-sm text-white/80">{banner.subtitle}</p>}
                    </div>
                    {isActive && (
                      <div className="absolute top-3 right-3 bg-[#00D5FF] text-black text-xs font-bold px-2 py-1 rounded-full">
                        ATIVO
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Categorias Rápidas */}
            <div className="mt-4 flex gap-3 sm:gap-6 overflow-x-auto py-6 px-4 -mx-4 sm:-mx-2 sm:px-2">
              {CATEGORIES.map(cat => {
                const isActive = activeCategory === cat.name;
                return (
                  <button
                    key={cat.name}
                    onClick={() => setActiveCategory(isActive ? null : cat.name)}
                    className="flex flex-col items-center gap-3 shrink-0 group lg:flex-1 lg:min-w-0"
                  >
                    <div
                      className={`w-16 h-16 sm:w-20 sm:h-20 md:w-24 md:h-24 lg:w-full lg:h-24 rounded-2xl md:rounded-3xl flex items-center justify-center text-2xl md:text-3xl lg:text-4xl transition-all backdrop-blur-md ${
                        isActive
                          ? 'bg-[#00D5FF]/15 border-2 border-[#00D5FF]/60 scale-105 shadow-[0_0_20px_rgba(0,213,255,0.2)]'
                          : 'bg-white/5 border border-white/10 group-hover:bg-white/10 group-hover:border-white/30 group-hover:scale-105'
                      }`}
                    >
                      {cat.icon}
                    </div>
                    <span className={`text-xs sm:text-sm md:text-base font-semibold transition-colors ${
                      isActive ? 'text-[#00D5FF]' : 'text-white/70 group-hover:text-white'
                    }`}>
                      {cat.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {(activeCategory || activePromotion) && (
          <div className="flex items-center gap-2 mb-4 flex-wrap">
            <span className="text-xs text-white/50">Filtrando por:</span>
            {activeCategory && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold"
                style={{ background: 'rgba(0,213,255,0.12)', color: '#00D5FF', border: '1px solid rgba(0,213,255,0.3)' }}>
                {CATEGORIES.find(c => c.name === activeCategory)?.icon} {activeCategory}
                <button onClick={() => setActiveCategory(null)} className="ml-1 hover:opacity-70 transition-opacity">
                  <X size={12} />
                </button>
              </span>
            )}
            {activePromotion && promotions && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold"
                style={{ background: 'rgba(255,107,0,0.12)', color: '#ff6b00', border: '1px solid rgba(255,107,0,0.3)' }}>
                🏷️ {promotions.find((p: any) => p.id === activePromotion)?.title}
                <button onClick={() => { setActivePromotion(null); setPromoBarberIds(null); }} className="ml-1 hover:opacity-70 transition-opacity">
                  <X size={12} />
                </button>
              </span>
            )}
            <span className="text-xs text-white/30">
              {processedBarbers.length} resultado{processedBarbers.length !== 1 ? 's' : ''}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
          <div className="flex gap-0" style={{ borderBottom: '1px solid var(--line)' }}>
            {(['barbers', 'feed'] as const).map((t, i) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className="px-5 py-3 text-[10px] font-bold uppercase tracking-widest transition-all"
                style={{
                  color: tab === t ? '#00D5FF' : 'var(--text-faint)',
                  borderBottom: tab === t ? '2px solid #00D5FF' : '2px solid transparent',
                  marginBottom: '-1px',
                  letterSpacing: '0.15em',
                }}
              >
                {i === 0 ? 'Profissionais' : 'Mural'}
              </button>
            ))}
          </div>

          {tab === 'barbers' && (
            <div className="flex items-center gap-3">
              {hasQuery && (
                <div
                  className="flex items-center gap-2 text-xs font-bold px-4 py-2 rounded-full"
                  style={{ color: '#00D5FF', border: '1px solid rgba(0, 213, 255, 0.3)', background: 'rgba(0, 213, 255, 0.1)' }}
                >
                  <MapPin size={13} />
                  <span>"{query}"</span>
                  <button onClick={handleClear} style={{ color: 'var(--text-faint)' }}>
                    <X size={11} />
                  </button>
                </div>
              )}
              <button
                onClick={() => setShowFilters(s => !s)}
                className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest px-4 py-2 rounded-full transition-all"
                style={{
                  color: showFilters ? '#fff' : 'var(--text-muted)',
                  background: showFilters ? 'linear-gradient(135deg, #00D5FF, #4D9EFF)' : 'transparent',
                  border: showFilters ? '1px solid transparent' : '1px solid rgba(255, 255, 255, 0.15)',
                  boxShadow: showFilters ? '0 4px 16px rgba(0, 213, 255, 0.3)' : 'none',
                }}
              >
                <SlidersHorizontal size={14} /> Filtros
              </button>
            </div>
          )}
        </div>

        {/* Painel de filtros */}
        {showFilters && tab === 'barbers' && (
          <div
            className="rounded-xl p-5 mb-6"
            style={{ background: 'var(--bg2)', border: '1px solid var(--line)' }}
          >
            <p className="text-xs uppercase tracking-widest mb-3" style={{ color: 'var(--text-faint)' }}>Avaliação mínima</p>
            <div className="flex gap-2 flex-wrap">
              {[0, 3, 4, 4.5].map(r => (
                <button
                  key={r}
                  onClick={() => setMinRating(r)}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-all"
                  style={{
                    color: minRating === r ? '#fff' : 'var(--text-muted)',
                    background: minRating === r ? '#00D5FF' : 'transparent',
                    border: `1px solid ${minRating === r ? '#00D5FF' : 'var(--line)'}`,
                    boxShadow: minRating === r ? '0 4px 16px rgba(0, 213, 255, 0.3)' : 'none',
                  }}
                >
                  {r === 0 ? 'Qualquer' : <><Star size={11} fill="currentColor" />{r}+</>}
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === 'barbers' && (
          <>
            {!loadingBarbers && (
              <p className="text-xs mb-5 uppercase tracking-wider" style={{ color: 'var(--text-faint)' }}>
                {hasQuery
                  ? <><span style={{ color: 'var(--text-muted)' }}>{processedBarbers.length}</span> resultado{processedBarbers.length !== 1 ? 's' : ''} para <span style={{ color: 'var(--gold)' }}>"{query}"</span></>
                  : <><span style={{ color: 'var(--text-muted)' }}>{processedBarbers.length}</span> profissiona{processedBarbers.length !== 1 ? 'is' : 'l'} disponív{processedBarbers.length !== 1 ? 'eis' : 'el'} na sua região</>
                }
              </p>
            )}

            {loadingBarbers ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="rounded-xl h-64 animate-pulse bg-zinc-900" />
                ))}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5">
                  {processedBarbers.map((barber, i) => <BarberCard key={barber.id} barber={barber} index={i} />)}
                  {!processedBarbers.length && (
                    <div className="col-span-full text-center py-20">
                      <div className="w-16 h-16 rounded-full bg-zinc-900 mx-auto mb-4 flex items-center justify-center">
                        <Search className="w-8 h-8 text-zinc-700" />
                      </div>
                      <p className="text-zinc-400 font-medium">Nenhum resultado encontrado</p>
                    </div>
                  )}
                </div>
                {hasMore && (
                  <div className="flex justify-center mt-8 pb-12">
                    <button
                      onClick={() => setPage(p => p + 1)}
                      className="px-8 py-3 rounded-lg text-xs font-medium uppercase tracking-widest transition-all"
                      style={{ color: 'var(--gold)', border: '1px solid var(--gold-line)' }}
                      onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'var(--gold-soft)'; }}
                      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
                    >
                      Carregar mais
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}

        {/* ABA MURAL */}
        {tab === 'feed' && (
          <div className="max-w-lg mx-auto pb-12">
            {loadingPosts ? (
              Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="rounded-xl h-96 animate-pulse mb-5" style={{ background: 'var(--bg2)' }} />
              ))
            ) : posts?.length === 0 ? (
              <div className="text-center py-20">
                <div
                  className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4"
                  style={{ background: 'var(--bg2)', border: '1px solid var(--line)' }}
                >
                  <Scissors className="w-7 h-7" style={{ color: 'var(--text-faint)' }} />
                </div>
                <p className="font-semibold" style={{ color: 'var(--text-muted)' }}>Nenhuma publicação ainda</p>
                <p className="text-sm mt-1" style={{ color: 'var(--text-faint)' }}>Os barbeiros ainda não postaram nada</p>
              </div>
            ) : (
              posts?.map(post => (
                <div key={post.id} className="mb-5">
                  <PostCard post={post} />
                </div>
              ))
            )}
          </div>
        )}

        {/* Banner Promocional Inferior (B2C) com Auto-Play */}
        <div className="w-full mt-16 mb-8 rounded-3xl overflow-hidden relative group h-64 sm:h-80 shadow-2xl">
          {BOTTOM_BANNERS.map((banner, index) => (
            <div 
              key={banner.id} 
              className={`absolute inset-0 flex items-center transition-opacity duration-1000 ${index === currentBottomBanner ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'}`}
            >
              <img src={banner.image} alt={banner.title} className="absolute inset-0 w-full h-full object-cover transition-transform duration-[10000ms] scale-105 group-hover:scale-110" />
              <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/60 to-transparent" />
              
              <div className="relative z-10 px-8 sm:px-16 max-w-2xl">
                <h2 className="text-3xl sm:text-5xl font-bold text-white mb-4 drop-shadow-lg">
                  {banner.title} <span className={`text-transparent bg-clip-text bg-gradient-to-r ${banner.highlightGradient}`}>{banner.highlight}</span> {banner.subtitle}
                </h2>
                <p className="text-white/80 text-lg sm:text-xl font-medium mb-8 drop-shadow-md">
                  {banner.description}
                </p>
                <button className={`px-8 py-3 bg-white text-black font-bold rounded-full transition-colors duration-300 shadow-[0_0_20px_rgba(255,255,255,0.1)] ${banner.buttonColor}`}>
                  {banner.buttonText}
                </button>
              </div>
            </div>
          ))}

          {/* Indicadores do Carrossel Inferior */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex gap-2">
            {BOTTOM_BANNERS.map((_, idx) => (
              <button 
                key={idx}
                onClick={() => setCurrentBottomBanner(idx)}
                className={`h-2 rounded-full transition-all duration-500 ${idx === currentBottomBanner ? 'w-8 bg-white' : 'w-2 bg-white/40 hover:bg-white/70'}`}
              />
            ))}
          </div>
        </div>

        {/* Footer by Flow */}
        <div className="w-full flex flex-col items-center justify-center py-10 mt-10 border-t border-white/5 opacity-50 hover:opacity-100 transition-opacity">
          <span className="text-[10px] uppercase tracking-widest text-white/50 mb-2 font-semibold">
            Powered by
          </span>
          <img src="/logo-flow.png" alt="Flow Logo" className="h-6 object-contain" style={{ filter: 'brightness(0) invert(1)' }} />
        </div>
      </div>

      {/* Gamificação Modal Removido - Agora Integrado na Impressora */}
    </div>
    </div>
  );
}