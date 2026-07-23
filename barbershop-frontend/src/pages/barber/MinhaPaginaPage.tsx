import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ExternalLink, Copy, Upload, Camera, Check, Save,
  Star, MapPin, Clock, Calendar, MessageCircle, Scissors,
  Phone, Share2, ArrowLeft, ArrowRight, CheckCircle, Sparkles,
  Plus, Pencil, Trash2, X, Image, ChevronUp, ChevronDown,
  ChevronRight, Palette, FileText, Eye, Smartphone, Tablet, Monitor,
  Newspaper, Send, Heart, MessageSquare, Store, Loader2, ImagePlus,
} from 'lucide-react';
import { api } from '../../api/client';
import { barbersApi, servicesApi, usersApi, myProductsApi } from '../../api/services';
import type { MyProductItem } from '../../api/services';
import type { Post } from '../../types';
import toast from 'react-hot-toast';
import type { BarberProfile, Service } from '../../types';
import { OnboardingWizard } from '../../components/OnboardingWizard';

const ACCENT_COLORS = [
  { name: 'Gold',   value: '#c8a55a' },
  { name: 'Teal',   value: '#5DCAA5' },
  { name: 'Purple', value: '#7F77DD' },
  { name: 'Coral',  value: '#D85A30' },
  { name: 'Blue',   value: '#378ADD' },
  { name: 'Pink',   value: '#ED93B1' },
];


const CATALOG_STYLES = [
  { id: 'neon', name: 'Dark Neon', desc: 'Moderno, com letreiros luminosos.' },
  { id: 'neon 2', name: 'Neon Premium', desc: 'Versão especial com luzes vibrantes.' },
  { id: 'Urban-Street', name: 'Urban Street', desc: 'Estilo street art e grafite urbano.' },
  { id: 'Luzes-Premium-Gold', name: 'Premium Gold', desc: 'Luxo dourado com mármore escuro.' },
  { id: 'human', name: 'Realista', desc: 'Fotos humanas com alta qualidade.' },
  { id: 'minimalist', name: 'Minimalista', desc: 'Desenhos elegantes preto e ouro.' },
  { id: 'vintage', name: 'Vintage', desc: 'Clássico retrô Old School.' }
];

const SERVICE_TEMPLATES = [
  { name: 'Corte de Cabelo', icon: '✂️', price: 40, duration: 30, category: 'Corte' },
  { name: 'Barba', icon: '🪒', price: 30, duration: 20, category: 'Barba' },
  { name: 'Corte + Barba', icon: '💈', price: 60, duration: 45, category: 'Combo' },
  { name: 'Sobrancelha', icon: '👁️', price: 15, duration: 10, category: 'Sobrancelha' },
  { name: 'Pigmentação', icon: '🎨', price: 80, duration: 40, category: 'Pigmentação' },
  { name: 'Degradê', icon: '🔥', price: 45, duration: 35, category: 'Corte' },
  { name: 'Hidratação', icon: '💧', price: 35, duration: 25, category: 'Tratamento' },
  { name: 'Relaxamento', icon: '🧴', price: 50, duration: 30, category: 'Tratamento' },
  { name: 'Platinado', icon: '⚡', price: 120, duration: 90, category: 'Química' },
  { name: 'Luzes', icon: '✨', price: 150, duration: 120, category: 'Química' },
  { name: 'Nevou', icon: '❄️', price: 100, duration: 60, category: 'Química' },
  { name: 'Selagem', icon: '🪮', price: 80, duration: 60, category: 'Tratamento' },
];

const AVAILABLE_ICONS = [
  '✂️', '🪒', '💈', '👁️', '🎨', '🔥', '💧', '🧴', '⚡', '✨', '❄️', '🪮',
  '💇', '💆', '🧔', '💎', '🌟', '👑', '🎯', '💪', '🧹', '🪞', '🧼', '💅',
];

function getServiceIcon(name: string): string {
  const lower = name.toLowerCase();
  const match = SERVICE_TEMPLATES.find(t => lower.includes(t.name.toLowerCase().split(' ')[0].toLowerCase()));
  return match?.icon || '✂️';
}

export function MinhaPaginaPage() {
  const qc = useQueryClient();
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const [pageTab, setPageTab] = useState<'pagina' | 'feed' | 'loja' | 'galeria'>('pagina');
  const [accentColor, setAccentColor] = useState('#c8a55a');
  const [catalogStyle, setCatalogStyle] = useState('neon');
  const [fidelixUrl, setFidelixUrl] = useState('');
  const [pageBgUrl, setPageBgUrl] = useState('/packs/catalog/Fundo/custom_pack_3.jpg');
  const [editForm, setEditForm] = useState({
    shopName: '',
    barberName: '',
    description: '',
    cep: '',
    neighborhood: '',
    city: '',
    state: '',
    address: '',
    number: '',
    specialties: '',
  });
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [cepLoading, setCepLoading] = useState(false);
  const [formLoaded, setFormLoaded] = useState(false);
  const [showWizard, setShowWizard] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  // Serviços — estados
  const [addServiceStep, setAddServiceStep] = useState<'closed' | 'type' | 'pick' | 'form' | 'combo'>('closed');
  const [newService, setNewService] = useState({ name: '', description: '', price: 0, duration: 30, category: 'Corte', icon: '✂️' });
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [editServiceForm, setEditServiceForm] = useState({ name: '', description: '', price: 0, duration: 30, category: 'Corte' });
  const [showIconPicker, setShowIconPicker] = useState<string | null>(null);
  const [serviceIcons, setServiceIcons] = useState<Record<string, string>>({});
  const [comboServices, setComboServices] = useState<typeof SERVICE_TEMPLATES[0][]>([]);
  const [comboName, setComboName] = useState('');
  const [serviceOrder, setServiceOrder] = useState<string[]>([]);
  const [pageBgColor, setPageBgColor] = useState<string>('transparent');
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    identity: true, info: false, appearance: false, services: false,
  });
  const toggleSection = (key: string) => setOpenSections(prev => ({ ...prev, [key]: !prev[key] }));

  const { data: profile, isLoading } = useQuery<BarberProfile>({
    queryKey: ['barber-profile-me'],
    queryFn: () => api.get('/barbers/me').then(r => r.data),
  });

  if (profile && !formLoaded) {
    const addrParts = (profile.address || '').match(/^(.+?),?\s*(\d+\w*)$/);
    setEditForm({
      shopName: profile.shopName || '',
      barberName: profile.barberName || '',
      description: profile.description || '',
      cep: '',
      neighborhood: profile.neighborhood || '',
      city: profile.city || '',
      state: profile.state || '',
      address: addrParts ? addrParts[1] : (profile.address || ''),
      number: addrParts ? addrParts[2] : '',
      specialties: profile.specialties || '',
    });
    setFidelixUrl(profile.fidelixUrl || '');
    if (profile.latitude != null && profile.longitude != null) {
      setCoords({ lat: profile.latitude, lng: profile.longitude });
    }
    if (profile.accentColor) {
      setAccentColor(profile.accentColor);
    }
    if (profile.catalogStyle) {
      const [stylePart, bgPart, headerPart] = profile.catalogStyle.split('|');
      setCatalogStyle(stylePart || 'neon');
      setPageBgUrl(bgPart || '/packs/catalog/Fundo/custom_pack_3.jpg');
      if (headerPart) setPageBgColor(headerPart);
    }
    setFormLoaded(true);
  }

  const handleCep = async () => {
    const cep = editForm.cep.replace(/\D/g, '');
    if (cep.length !== 8) {
      toast.error('CEP inválido. Digite 8 dígitos.');
      return;
    }
    setCepLoading(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const data = await res.json();
      if (data.erro) {
        toast.error('CEP não encontrado.');
        return;
      }
      setEditForm(f => ({
        ...f,
        address: data.logradouro || f.address,
        neighborhood: data.bairro || f.neighborhood,
        city: data.localidade || f.city,
        state: data.uf || f.state,
      }));
      const geoQuery = [data.logradouro, data.localidade, data.uf].filter(Boolean).join(', ');
      try {
        const geoRes = await fetch(
          `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(geoQuery)}`,
          { headers: { 'Accept-Language': 'pt-BR' } }
        );
        const geoData = await geoRes.json();
        if (geoData?.length) {
          setCoords({ lat: parseFloat(geoData[0].lat), lng: parseFloat(geoData[0].lon) });
        }
      } catch { /* geocoding optional */ }
      toast.success('Endereço encontrado!');
    } catch {
      toast.error('Erro ao buscar CEP.');
    } finally {
      setCepLoading(false);
    }
  };

  const [previewDevice, setPreviewDevice] = useState<'mobile' | 'tablet' | 'desktop'>('mobile');
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(800);

  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (let entry of entries) {
        setContainerWidth(entry.contentRect.width);
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  const getMockupSize = () => {
    if (previewDevice === 'mobile') {
      const maxW = Math.max(320, containerWidth - 32);
      const scale = Math.min(1.15, maxW / 375);
      return { width: 375, height: 650, scale: Math.max(0.5, scale) };
    }
    if (previewDevice === 'tablet') {
      const targetWidth = 768;
      const maxW = Math.max(320, containerWidth - 48);
      const scale = Math.min(1.15, maxW / targetWidth);
      return { width: targetWidth, height: 750, scale };
    }
    // desktop
    const targetWidth = 1024; // Menor largura alvo faz os elementos ficarem proporcionalmente maiores
    const maxW = Math.max(320, containerWidth - 48);
    const scale = Math.min(2.0, maxW / targetWidth); // Permite escalar muito mais
    return { width: targetWidth, height: 750, scale };
  };

  const mockup = getMockupSize();

  const sendPreviewUpdate = useCallback(() => {
    const iframe = iframeRef.current;
    if (!iframe?.contentWindow || !profile) return;
    iframe.contentWindow.postMessage({
      type: 'flow-preview-update',
      payload: {
        shopName: editForm.shopName || profile.shopName,
        description: editForm.description || profile.description,
        neighborhood: editForm.neighborhood || profile.neighborhood,
        city: editForm.city || profile.city,
        specialties: editForm.specialties || profile.specialties,
        accentColor,
        catalogStyle,
        bannerUrl: profile.bannerUrl,
        profilePhotoUrl: profile.profilePhotoUrl,
        logoUrl: profile.logoUrl,
        serviceOrder,
        pageBgColor,
        pageBgUrl,
        fidelixUrl,
      },
    }, '*');
  }, [editForm, accentColor, catalogStyle, profile, serviceOrder, pageBgColor, pageBgUrl, fidelixUrl]);

  useEffect(() => {
    sendPreviewUpdate();
  }, [sendPreviewUpdate]);

  const reloadPreview = () => {
    qc.invalidateQueries({ queryKey: ['barber-profile-me'] });
    const iframe = iframeRef.current;
    if (iframe?.contentWindow) iframe.contentWindow.location.reload();
  };

  // Serviços — mutations
  const createServiceMut = useMutation({
    mutationFn: (s: typeof newService) =>
      servicesApi.create({ name: s.name, description: s.description || undefined, price: s.price, durationMinutes: s.duration, category: s.category }),
    onSuccess: () => {
      toast.success('Serviço criado!');
      setNewService({ name: '', description: '', price: 0, duration: 30, category: 'Corte', icon: '✂️' });
      setComboServices([]); setComboName('');
      setAddServiceStep('closed');
      reloadPreview();
    },
    onError: () => toast.error('Erro ao criar serviço.'),
  });

  const updateServiceMut = useMutation({
    mutationFn: ({ id, data }: { id: string; data: typeof editServiceForm }) =>
      servicesApi.update(id, { name: data.name, description: data.description || undefined, price: data.price, durationMinutes: data.duration, category: data.category }),
    onSuccess: () => {
      toast.success('Serviço atualizado!');
      setEditingServiceId(null);
      reloadPreview();
    },
    onError: () => toast.error('Erro ao atualizar.'),
  });

  const deleteServiceMut = useMutation({
    mutationFn: (id: string) => servicesApi.delete(id),
    onSuccess: () => {
      toast.success('Serviço removido.');
      reloadPreview();
    },
    onError: () => toast.error('Erro ao remover.'),
  });

  const servicePhotoMut = useMutation({
    mutationFn: ({ id, file }: { id: string; file: File }) => servicesApi.uploadPhoto(id, file),
    onSuccess: () => {
      toast.success('Foto atualizada!');
      reloadPreview();
    },
    onError: () => toast.error('Erro ao enviar foto.'),
  });

  const saveMutation = useMutation({
    mutationFn: (data: typeof editForm) =>
      api.put('/barbers/profile', {
        shopName: data.shopName,
        barberName: data.barberName || profile?.barberName || '',
        description: data.description,
        neighborhood: data.neighborhood,
        city: data.city,
        state: data.state,
        address: data.number ? `${data.address}, ${data.number}` : data.address,
        specialties: data.specialties,
        whatsApp: profile?.whatsApp ?? '',
        accentColor: accentColor,
        catalogStyle: `${catalogStyle}|${pageBgUrl}|${pageBgColor}`,
        latitude: coords?.lat,
        longitude: coords?.lng,
        fidelixUrl: fidelixUrl || null,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['barber-profile-me'] });
      toast.success('Página atualizada!');
    },
    onError: () => toast.error('Erro ao salvar.'),
  });

  const bannerMutation = useMutation({
    mutationFn: (file: File) => barbersApi.uploadBanner(file),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['barber-profile-me'] });
      toast.success('Banner atualizado!');
    },
  });

  const photoMutation = useMutation({
    mutationFn: (file: File) => usersApi.uploadProfilePhoto(file),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['barber-profile-me'] });
      toast.success('Foto atualizada!');
    },
  });

  const logoMutation = useMutation({
    mutationFn: (file: File) => barbersApi.uploadLogo(file),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['barber-profile-me'] });
      toast.success('Logo atualizada!');
    },
  });

  const handleCopyLink = () => {
    if (!profile) return;
    const url = `${window.location.origin}/b/${profile.id}`;
    navigator.clipboard.writeText(url);
    toast.success('Link copiado!');
  };

  const handleOpenPage = () => {
    if (!profile) return;
    window.open(`/b/${profile.id}`, '_blank');
  };

  const services = profile?.services ?? [];
  const sortedServices = useMemo(() => {
    if (serviceOrder.length === 0) return services;
    return [...services].sort((a, b) => {
      const ia = serviceOrder.indexOf(a.id);
      const ib = serviceOrder.indexOf(b.id);
      if (ia === -1 && ib === -1) return 0;
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
  }, [services, serviceOrder]);

  const moveService = useCallback((id: string, dir: -1 | 1) => {
    const ids = sortedServices.map(s => s.id);
    const idx = ids.indexOf(id);
    const target = idx + dir;
    if (target < 0 || target >= ids.length) return;
    [ids[idx], ids[target]] = [ids[target], ids[idx]];
    setServiceOrder(ids);
  }, [sortedServices]);

  if (isLoading) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="w-8 h-8 border-4 border-t-transparent rounded-full animate-spin" style={{ borderColor: 'var(--gold)', borderTopColor: 'transparent' }} />
    </div>
  );

  if (!profile) return (
    <div className="min-h-screen flex items-center justify-center">
      <p style={{ color: 'var(--text-faint)' }}>Perfil não encontrado.</p>
    </div>
  );

  if (pageTab === 'feed') return <FeedTab barberId={profile.id} onBack={() => setPageTab('pagina')} />;
  if (pageTab === 'loja') return <LojaTab barberId={profile.id} onBack={() => setPageTab('pagina')} />;
  if (pageTab === 'galeria') return <GaleriaTab photos={profile.photos} onBack={() => setPageTab('pagina')} />;

  const accent = accentColor;
  const needsOnboarding = profile.services.length === 0 && !profile.description;

  if (needsOnboarding) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        {!showWizard && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass-panel !rounded-3xl p-10 max-w-md w-full text-center"
          >
            <div className="w-16 h-16 mx-auto mb-5 rounded-2xl flex items-center justify-center" style={{ background: `${accent}20` }}>
              <Sparkles size={28} style={{ color: accent }} />
            </div>
            <h1 className="text-2xl font-bold mb-2" style={{ color: 'var(--text)', fontFamily: 'var(--font-display)' }}>
              Crie sua página
            </h1>
            <p className="text-sm mb-6 leading-relaxed" style={{ color: 'var(--text-faint)' }}>
              Monte a página do seu negócio em poucos passos. Seus clientes vão poder agendar, ver seus serviços e muito mais.
            </p>
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setShowWizard(true)}
              className="w-full py-3.5 rounded-xl text-sm font-semibold uppercase tracking-wider transition-all"
              style={{ background: accent, color: '#0a0a0a' }}
            >
              Criar minha página
            </motion.button>
          </motion.div>
        )}

        <AnimatePresence>
          {showWizard && (
            <OnboardingWizard
              initialData={{ shopName: profile.shopName, barberName: profile.barberName, whatsApp: profile.whatsApp }}
              onComplete={() => { setShowWizard(false); qc.invalidateQueries({ queryKey: ['barber-profile-me'] }); }}
              onClose={() => setShowWizard(false)}
            />
          )}
        </AnimatePresence>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[1400px] mx-auto px-5 sm:px-8 py-8 h-screen overflow-hidden flex flex-col">
      <AnimatePresence>
        {showWizard && (
          <OnboardingWizard
            initialData={{ shopName: profile.shopName, barberName: profile.barberName, whatsApp: profile.whatsApp }}
            onComplete={() => { setShowWizard(false); qc.invalidateQueries({ queryKey: ['barber-profile-me'] }); }}
            onClose={() => setShowWizard(false)}
          />
        )}
      </AnimatePresence>
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between mb-6"
      >
        <div>
          <h1 className="text-xl font-bold" style={{ color: 'var(--text)', fontFamily: 'var(--font-display)' }}>
            Minha Página
          </h1>
          <p className="text-xs mt-1" style={{ color: 'var(--text-faint)' }}>
            Veja como seus clientes enxergam e personalize
          </p>
          <div className="flex gap-1 p-1 rounded-lg mt-2 w-fit" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
            {([
              { id: 'pagina', label: 'Página' },
              { id: 'feed', label: 'Feed' },
              { id: 'loja', label: 'Loja' },
              { id: 'galeria', label: 'Galeria' },
            ] as const).map(t => (
              <button
                key={t.id}
                onClick={() => setPageTab(t.id)}
                className="px-3 py-1.5 rounded-md text-[10px] font-bold uppercase tracking-wider transition-all"
                style={{ background: pageTab === t.id ? 'rgba(77,158,255,0.15)' : 'transparent', color: pageTab === t.id ? '#4D9EFF' : 'var(--text-faint)' }}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex gap-2">
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={handleOpenPage}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium transition-all"
            style={{ color: 'var(--text-muted)', border: '1px solid rgba(255,255,255,0.06)', background: 'rgba(255,255,255,0.03)' }}
          >
            <ExternalLink size={14} /> Abrir página
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={handleCopyLink}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium transition-all"
            style={{ background: accent, color: 'var(--bg)' }}
          >
            <Copy size={14} /> Copiar link
          </motion.button>
        </div>
      </motion.div>

      <div className="grid gap-5 items-start flex-1 min-h-0" style={{ gridTemplateColumns: '340px 1fr' }}>

        {/* ── EDITOR PANEL ── */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.1 }}
          className="flex flex-col gap-3 overflow-y-auto pr-1"
          style={{ maxHeight: '100%', scrollbarWidth: 'thin', scrollbarColor: 'rgba(255,255,255,0.15) transparent' }}
        >

          {/* ═══ SEÇÃO 1: Identidade Visual ═══ */}
          <div className="rounded-2xl" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', backdropFilter: 'blur(16px)' }}>
            <button
              onClick={() => toggleSection('identity')}
              className="w-full flex items-center justify-between px-4 py-3 transition-all hover:bg-white/[0.02]"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: `${accent}15` }}>
                  <Eye size={14} style={{ color: accent }} />
                </div>
                <div className="text-left">
                  <p className="text-xs font-semibold" style={{ color: 'var(--text)' }}>Identidade Visual</p>
                  <p className="text-[9px]" style={{ color: 'var(--text-faint)' }}>Banner, logo e foto de perfil</p>
                </div>
              </div>
              <motion.div animate={{ rotate: openSections.identity ? 90 : 0 }} transition={{ duration: 0.2 }}>
                <ChevronRight size={16} style={{ color: 'var(--text-faint)' }} />
              </motion.div>
            </button>
            <AnimatePresence>
              {openSections.identity && (
                <motion.div
                  initial={{ height: 0, opacity: 0, overflow: 'hidden' }}
                  animate={{ height: 'auto', opacity: 1, overflow: 'visible' }}
                  exit={{ height: 0, opacity: 0, overflow: 'hidden' }}
                  transition={{ duration: 0.25 }}
                >
                  <div className="px-4 pb-4 space-y-4" style={{ borderTop: '1px solid rgba(255,255,255,0.04)' }}>
                    <div className="pt-3" />
                    {/* Banner */}
                    <div>
                      <label className="text-[10px] uppercase tracking-widest mb-1.5 block" style={{ color: 'var(--text-faint)' }}>Banner</label>
                      <input ref={bannerInputRef} type="file" accept="image/*" className="hidden"
                        onChange={e => { const file = e.target.files?.[0]; if (file) bannerMutation.mutate(file); }} />
                      <button
                        onClick={() => bannerInputRef.current?.click()}
                        className="w-full h-20 rounded-xl flex items-center justify-center gap-2 text-xs transition-all overflow-hidden relative"
                        style={{ border: '1px dashed rgba(255,255,255,0.08)', color: 'var(--text-faint)', background: 'rgba(255,255,255,0.02)' }}
                      >
                        {profile.bannerUrl && <img src={profile.bannerUrl} alt="" className="absolute inset-0 w-full h-full object-cover opacity-40" />}
                        <span className="relative z-10 flex items-center gap-2">
                          {bannerMutation.isPending ? (
                            <div className="w-4 h-4 border-2 border-t-transparent rounded-full animate-spin" style={{ borderColor: accent, borderTopColor: 'transparent' }} />
                          ) : (<><Upload size={16} /> {profile.bannerUrl ? 'Trocar banner' : 'Enviar banner'}</>)}
                        </span>
                      </button>
                    </div>
                    {/* Logo */}
                    <div>
                      <label className="text-[10px] uppercase tracking-widest mb-1.5 block" style={{ color: 'var(--text-faint)' }}>Logo</label>
                      <input ref={logoInputRef} type="file" accept="image/*" className="hidden"
                        onChange={e => { const file = e.target.files?.[0]; if (file) logoMutation.mutate(file); }} />
                      <div className="flex items-center gap-3">
                        {profile.logoUrl ? (
                          <img src={profile.logoUrl} alt="Logo" className="h-14 max-w-[140px] object-contain" style={{ filter: 'brightness(0.8)' }} />
                        ) : (
                          <div className="h-10 w-10 rounded-lg flex items-center justify-center text-xs"
                            style={{ background: 'rgba(255,255,255,0.04)', border: '1px dashed rgba(255,255,255,0.1)', color: 'var(--text-faint)' }}>Logo</div>
                        )}
                        <button onClick={() => logoInputRef.current?.click()}
                          className="text-xs px-3 py-1.5 rounded-lg transition-all"
                          style={{ border: '1px solid rgba(255,255,255,0.06)', color: 'var(--text-muted)', background: 'rgba(255,255,255,0.03)' }}>
                          {logoMutation.isPending ? (
                            <div className="w-3 h-3 border-2 border-t-transparent rounded-full animate-spin inline-block" style={{ borderColor: accent, borderTopColor: 'transparent' }} />
                          ) : (<><Upload size={12} className="inline mr-1" /> {profile.logoUrl ? 'Trocar' : 'Enviar'}</>)}
                        </button>
                      </div>
                    </div>
                    {/* Foto de perfil */}
                    <div>
                      <label className="text-[10px] uppercase tracking-widest mb-1.5 block" style={{ color: 'var(--text-faint)' }}>Foto de perfil</label>
                      <input ref={photoInputRef} type="file" accept="image/*" className="hidden"
                        onChange={e => { const file = e.target.files?.[0]; if (file) photoMutation.mutate(file); }} />
                      <div className="flex items-center gap-3">
                        {profile.profilePhotoUrl ? (
                          <img src={profile.profilePhotoUrl} alt="" className="w-12 h-12 rounded-xl object-cover" style={{ border: `2px solid ${accent}` }} />
                        ) : (
                          <div className="w-12 h-12 rounded-xl flex items-center justify-center text-lg font-bold"
                            style={{ background: `${accent}22`, color: accent, border: `2px solid ${accent}33` }}>{profile.barberName[0]}</div>
                        )}
                        <button onClick={() => photoInputRef.current?.click()}
                          className="text-xs px-3 py-1.5 rounded-lg transition-all"
                          style={{ border: '1px solid rgba(255,255,255,0.06)', color: 'var(--text-muted)', background: 'rgba(255,255,255,0.03)' }}>
                          <Camera size={12} className="inline mr-1" /> Alterar
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* ═══ SEÇÃO 2: Informações ═══ */}
          <div className="rounded-2xl" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', backdropFilter: 'blur(16px)' }}>
            <button
              onClick={() => toggleSection('info')}
              className="w-full flex items-center justify-between px-4 py-3 transition-all hover:bg-white/[0.02]"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: `${accent}15` }}>
                  <FileText size={14} style={{ color: accent }} />
                </div>
                <div className="text-left">
                  <p className="text-xs font-semibold" style={{ color: 'var(--text)' }}>Informações</p>
                  <p className="text-[9px]" style={{ color: 'var(--text-faint)' }}>Nome, descrição e localização</p>
                </div>
              </div>
              <motion.div animate={{ rotate: openSections.info ? 90 : 0 }} transition={{ duration: 0.2 }}>
                <ChevronRight size={16} style={{ color: 'var(--text-faint)' }} />
              </motion.div>
            </button>
            <AnimatePresence>
              {openSections.info && (
                <motion.div
                  initial={{ height: 0, opacity: 0, overflow: 'hidden' }}
                  animate={{ height: 'auto', opacity: 1, overflow: 'visible' }}
                  exit={{ height: 0, opacity: 0, overflow: 'hidden' }}
                  transition={{ duration: 0.25 }}
                >
                  <div className="px-4 pb-4 space-y-3" style={{ borderTop: '1px solid rgba(255,255,255,0.04)' }}>
                    <div className="pt-3" />
                    <div>
                      <label className="text-[10px] uppercase tracking-widest mb-1 block" style={{ color: 'var(--text-faint)' }}>Nome do espaço</label>
                      <input value={editForm.shopName} onChange={e => setEditForm(f => ({ ...f, shopName: e.target.value }))}
                        className="w-full px-3 py-2 rounded-lg text-sm outline-none transition-all"
                        style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)', color: 'var(--text)' }} />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase tracking-widest mb-1 block" style={{ color: 'var(--text-faint)' }}>Nome do barbeiro</label>
                      <input value={editForm.barberName} onChange={e => setEditForm(f => ({ ...f, barberName: e.target.value }))}
                        className="w-full px-3 py-2 rounded-lg text-sm outline-none transition-all"
                        style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)', color: 'var(--text)' }} />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase tracking-widest mb-1 block" style={{ color: 'var(--text-faint)' }}>Descrição</label>
                      <textarea value={editForm.description} onChange={e => setEditForm(f => ({ ...f, description: e.target.value }))} rows={3}
                        className="w-full px-3 py-2 rounded-lg text-sm outline-none resize-none transition-all"
                        style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)', color: 'var(--text)' }} />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase tracking-widest mb-1 block" style={{ color: 'var(--text-faint)' }}>CEP</label>
                      <div className="flex gap-2">
                        <input value={editForm.cep} onChange={e => setEditForm(f => ({ ...f, cep: e.target.value.replace(/\D/g, '').slice(0, 8) }))}
                          placeholder="00000-000" maxLength={9}
                          className="w-32 px-3 py-2 rounded-lg text-sm outline-none transition-all"
                          style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)', color: 'var(--text)' }} />
                        <button
                          type="button"
                          onClick={handleCep}
                          disabled={cepLoading}
                          className="px-3 rounded-lg text-[10px] font-semibold uppercase tracking-wider whitespace-nowrap transition-all disabled:opacity-50"
                          style={{ background: `${accent}15`, color: accent, border: `1px solid ${accent}30` }}
                        >
                          {cepLoading ? '...' : 'Buscar'}
                        </button>
                      </div>
                      {coords && (
                        <p className="text-[10px] mt-1 flex items-center gap-1" style={{ color: '#4ADE80' }}>
                          <Check size={11} /> Localização encontrada
                        </p>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] uppercase tracking-widest mb-1 block" style={{ color: 'var(--text-faint)' }}>Bairro</label>
                        <input value={editForm.neighborhood} onChange={e => setEditForm(f => ({ ...f, neighborhood: e.target.value }))}
                          className="w-full px-3 py-2 rounded-lg text-sm outline-none transition-all"
                          style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)', color: 'var(--text)' }} />
                      </div>
                      <div>
                        <label className="text-[10px] uppercase tracking-widest mb-1 block" style={{ color: 'var(--text-faint)' }}>Cidade</label>
                        <input value={editForm.city} onChange={e => setEditForm(f => ({ ...f, city: e.target.value }))}
                          className="w-full px-3 py-2 rounded-lg text-sm outline-none transition-all"
                          style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)', color: 'var(--text)' }} />
                      </div>
                    </div>
                    <div className="grid grid-cols-[1fr_80px] gap-2">
                      <div>
                        <label className="text-[10px] uppercase tracking-widest mb-1 block" style={{ color: 'var(--text-faint)' }}>Endereço</label>
                        <input value={editForm.address} onChange={e => setEditForm(f => ({ ...f, address: e.target.value }))}
                          placeholder="Rua Exemplo"
                          className="w-full px-3 py-2 rounded-lg text-sm outline-none transition-all"
                          style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)', color: 'var(--text)' }} />
                      </div>
                      <div>
                        <label className="text-[10px] uppercase tracking-widest mb-1 block" style={{ color: 'var(--text-faint)' }}>Nº</label>
                        <input value={editForm.number} onChange={e => setEditForm(f => ({ ...f, number: e.target.value }))}
                          placeholder="123"
                          className="w-full px-3 py-2 rounded-lg text-sm outline-none transition-all"
                          style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)', color: 'var(--text)' }} />
                      </div>
                    </div>
                    <div>
                      <label className="text-[10px] uppercase tracking-widest mb-1 block" style={{ color: 'var(--text-faint)' }}>Especialidades</label>
                      <input value={editForm.specialties} onChange={e => setEditForm(f => ({ ...f, specialties: e.target.value }))}
                        placeholder="Degradê, Barba, Social..."
                        className="w-full px-3 py-2 rounded-lg text-sm outline-none transition-all"
                        style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)', color: 'var(--text)' }} />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase tracking-widest mb-1 block" style={{ color: 'var(--text-faint)' }}>Link do Fidelix (opcional)</label>
                      <input value={fidelixUrl} onChange={e => setFidelixUrl(e.target.value)}
                        placeholder="https://fidelix.app/c/sua-barbearia"
                        className="w-full px-3 py-2 rounded-lg text-sm outline-none transition-all"
                        style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)', color: 'var(--text)' }} />
                      <p className="text-[10px] mt-1" style={{ color: 'var(--text-faint)' }}>
                        Se você usa o Fidelix, cole o link do seu cartão de fidelidade aqui. Ele aparece como um cartão clicável na sua página pública.
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* ═══ SEÇÃO 3: Aparência ═══ */}
          <div className="rounded-2xl" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', backdropFilter: 'blur(16px)' }}>
            <button
              onClick={() => toggleSection('appearance')}
              className="w-full flex items-center justify-between px-4 py-3 transition-all hover:bg-white/[0.02]"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: `${accent}15` }}>
                  <Palette size={14} style={{ color: accent }} />
                </div>
                <div className="text-left">
                  <p className="text-xs font-semibold" style={{ color: 'var(--text)' }}>Aparência</p>
                  <p className="text-[9px]" style={{ color: 'var(--text-faint)' }}>Cores, header e estilo visual</p>
                </div>
              </div>
              <motion.div animate={{ rotate: openSections.appearance ? 90 : 0 }} transition={{ duration: 0.2 }}>
                <ChevronRight size={16} style={{ color: 'var(--text-faint)' }} />
              </motion.div>
            </button>
            <AnimatePresence>
              {openSections.appearance && (
                <motion.div
                  initial={{ height: 0, opacity: 0, overflow: 'hidden' }}
                  animate={{ height: 'auto', opacity: 1, overflow: 'visible' }}
                  exit={{ height: 0, opacity: 0, overflow: 'hidden' }}
                  transition={{ duration: 0.25 }}
                >
                  <div className="px-4 pb-4 space-y-5" style={{ borderTop: '1px solid rgba(255,255,255,0.04)' }}>
                    <div className="pt-3" />
                    {/* Cor destaque */}
                    <div>
                      <label className="text-[10px] uppercase tracking-widest mb-2 block" style={{ color: 'var(--text-faint)' }}>Cor destaque</label>
                      <div className="flex gap-2">
                        {ACCENT_COLORS.map(c => (
                          <button key={c.value} onClick={() => setAccentColor(c.value)}
                            className="w-7 h-7 rounded-full transition-all"
                            style={{
                              background: c.value,
                              border: accentColor === c.value ? '3px solid var(--text)' : '2px solid transparent',
                              transform: accentColor === c.value ? 'scale(1.15)' : 'scale(1)',
                            }} title={c.name} />
                        ))}
                      </div>
                    </div>
                    {/* Cor do header */}
                    <div>
                      <label className="text-[10px] uppercase tracking-widest mb-2 block" style={{ color: 'var(--text-faint)' }}>Cor do header</label>
                      <div className="flex gap-1.5 flex-wrap">
                        {[
                          { value: 'transparent', label: 'Padrão' },
                          { value: '#0a0908', label: '' }, { value: '#1a1a1a', label: '' },
                          { value: '#1c1917', label: '' }, { value: '#27272a', label: '' },
                          { value: '#ffffff', label: '' }, { value: '#f5f5f4', label: '' },
                          { value: '#1e293b', label: '' }, { value: '#172554', label: '' },
                          { value: '#14532d', label: '' }, { value: '#4a1d2e', label: '' },
                          { value: '#3b0764', label: '' },
                        ].map(opt => (
                          <button key={opt.value} onClick={() => setPageBgColor(opt.value)}
                            className="w-7 h-7 rounded-lg transition-all flex items-center justify-center text-[7px] font-medium"
                            style={{
                              background: opt.value === 'transparent' ? 'repeating-conic-gradient(rgba(255,255,255,0.1) 0% 25%, transparent 0% 50%) 50% / 8px 8px' : opt.value,
                              border: pageBgColor === opt.value ? `2px solid ${accent}` : '1px solid rgba(255,255,255,0.08)',
                              color: 'var(--text-faint)',
                            }}>
                            {opt.label === 'Padrão' ? '∅' : ''}
                          </button>
                        ))}
                      </div>
                    </div>
                    {/* Fundo da página */}
                    <div>
                      <label className="text-[10px] uppercase tracking-widest mb-2 block" style={{ color: 'var(--text-faint)' }}>Fundo da página</label>
                      <p className="text-[9px] mb-3" style={{ color: 'var(--text-faint)' }}>Escolha o fundo que aparece atrás do conteúdo.</p>
                      <div className="grid grid-cols-3 gap-2">
                        {[
                          { mobile: '/packs/catalog/Fundo/custom_pack_3.jpg', pc: '/packs/catalog/Fundo/custom_pack_2.jpg', label: 'Mármore' },
                          { mobile: '/packs/catalog/Fundo/custom_pack_5.jpg', pc: '/packs/catalog/Fundo/custom_pack_4.jpg', label: 'Cristal' },
                          { mobile: '/packs/catalog/Fundo/custom_pack_7.png', pc: '/packs/catalog/Fundo/custom_pack_6.jpg', label: 'Matrix' },
                          { mobile: '/packs/catalog/Fundo/custom_pack_9.jpg', pc: '/packs/catalog/Fundo/custom_pack_8.jpg', label: 'Royal' },
                          { mobile: '/packs/catalog/Fundo/custom_pack_11.jpg', pc: '/packs/catalog/Fundo/custom_pack_10.jpg', label: 'Mandala' },
                        ].map(bg => (
                          <button
                            key={bg.mobile}
                            onClick={() => setPageBgUrl(bg.mobile)}
                            className={`relative rounded-xl overflow-hidden border-2 transition-all group ${pageBgUrl === bg.mobile ? 'scale-[1.03]' : 'hover:border-zinc-500'}`}
                            style={{ borderColor: pageBgUrl === bg.mobile ? accent : 'rgba(255,255,255,0.06)' }}
                          >
                            <div className="aspect-[4/3] w-full relative">
                              <img src={bg.pc} alt={bg.label} className="w-full h-full object-cover" />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
                              {pageBgUrl === bg.mobile && (
                                <div className="absolute top-1 right-1 w-5 h-5 rounded-full flex items-center justify-center bg-black/50" style={{ color: accent }}>
                                  <CheckCircle size={12} className="fill-current text-black" />
                                </div>
                              )}
                            </div>
                            <p className="text-[9px] text-center py-1.5 font-medium" style={{ color: pageBgUrl === bg.mobile ? accent : 'var(--text-faint)', background: 'rgba(0,0,0,0.4)' }}>{bg.label}</p>
                          </button>
                        ))}
                      </div>
                    </div>
                    {/* Estilo visual */}
                    <div>
                      <label className="text-[10px] uppercase tracking-widest mb-2 block" style={{ color: 'var(--text-faint)' }}>Estilo dos serviços</label>
                      <p className="text-[9px] mb-3" style={{ color: 'var(--text-faint)' }}>As capas dos serviços mudam automaticamente.</p>
                      <div className="grid grid-cols-2 gap-2">
                        {CATALOG_STYLES.map(style => (
                          <div key={style.id} onClick={() => setCatalogStyle(style.id)}
                            className={`relative cursor-pointer rounded-xl overflow-hidden border-2 transition-all ${catalogStyle === style.id ? 'scale-[1.02]' : 'hover:border-zinc-600'}`}
                            style={{ borderColor: catalogStyle === style.id ? accent : 'rgba(255,255,255,0.06)' }}>
                            <div className="h-20 w-full relative">
                              <img src={`/packs/catalog/${style.id}/corte.png`} alt={style.name} className="w-full h-full object-cover" />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
                              {catalogStyle === style.id && (
                                <div className="absolute top-1 right-1 w-5 h-5 rounded-full flex items-center justify-center bg-black/50" style={{ color: accent }}>
                                  <CheckCircle size={12} className="fill-current text-black" />
                                </div>
                              )}
                            </div>
                            <div className="p-2 bg-zinc-900/50">
                              <h3 className="font-bold text-white text-[11px]">{style.name}</h3>
                              <p className="text-[9px] text-zinc-400 mt-0.5 leading-tight">{style.desc}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                      <div className="mt-3 p-2.5 rounded-xl border border-dashed border-zinc-700 bg-zinc-900/30 text-center">
                        <Sparkles size={14} className="mx-auto mb-1 text-zinc-500" />
                        <h4 className="text-[10px] font-bold text-zinc-300">Gerador com IA (Em Breve)</h4>
                        <p className="text-[8px] text-zinc-500 mt-0.5">Plano Premium V2 — artes exclusivas em tempo real</p>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* ═══ SEÇÃO 4: Serviços ═══ */}
          <div className="rounded-2xl" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', backdropFilter: 'blur(16px)' }}>
            <button
              onClick={() => toggleSection('services')}
              className="w-full flex items-center justify-between px-4 py-3 transition-all hover:bg-white/[0.02]"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: `${accent}15` }}>
                  <Scissors size={14} style={{ color: accent }} />
                </div>
                <div className="text-left">
                  <p className="text-xs font-semibold" style={{ color: 'var(--text)' }}>Serviços</p>
                  <p className="text-[9px]" style={{ color: 'var(--text-faint)' }}>{profile.services.length} cadastrado{profile.services.length !== 1 ? 's' : ''}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span
                  onClick={e => { e.stopPropagation(); setAddServiceStep('type'); }}
                  className="flex items-center gap-1 text-[9px] font-semibold px-2 py-1 rounded-lg transition-all hover:opacity-80"
                  style={{ background: `${accent}18`, color: accent, border: `1px solid ${accent}30` }}
                >
                  <Plus size={10} /> Novo
                </span>
                <motion.div animate={{ rotate: openSections.services ? 90 : 0 }} transition={{ duration: 0.2 }}>
                  <ChevronRight size={16} style={{ color: 'var(--text-faint)' }} />
                </motion.div>
              </div>
            </button>
            <AnimatePresence>
              {openSections.services && (
                <motion.div
                  initial={{ height: 0, opacity: 0, overflow: 'hidden' }}
                  animate={{ height: 'auto', opacity: 1, overflow: 'visible' }}
                  exit={{ height: 0, opacity: 0, overflow: 'hidden' }}
                  transition={{ duration: 0.25 }}
                >
                  <div className="px-4 pb-4" style={{ borderTop: '1px solid rgba(255,255,255,0.04)' }}>
                    <div className="pt-3" />
                    <div className="flex flex-col gap-2">
                      {sortedServices.map((s, idx) => (
                        <div key={s.id} className="p-2.5 rounded-xl transition-all" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)' }}>
                          {editingServiceId === s.id ? (
                            <div className="space-y-2">
                              <input value={editServiceForm.name} onChange={e => setEditServiceForm(f => ({ ...f, name: e.target.value }))}
                                className="w-full px-2 py-1 rounded-lg text-xs outline-none"
                                style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)', color: 'var(--text)' }} />
                              <input value={editServiceForm.description} onChange={e => setEditServiceForm(f => ({ ...f, description: e.target.value }))}
                                placeholder="Descrição" className="w-full px-2 py-1 rounded-lg text-xs outline-none"
                                style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)', color: 'var(--text)' }} />
                              <div className="grid grid-cols-2 gap-2">
                                <input type="number" value={editServiceForm.price} onChange={e => setEditServiceForm(f => ({ ...f, price: Number(e.target.value) }))}
                                  className="px-2 py-1 rounded-lg text-xs outline-none"
                                  style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)', color: 'var(--text)' }} />
                                <input type="number" value={editServiceForm.duration} onChange={e => setEditServiceForm(f => ({ ...f, duration: Number(e.target.value) }))}
                                  className="px-2 py-1 rounded-lg text-xs outline-none"
                                  style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)', color: 'var(--text)' }} />
                              </div>
                              <div className="flex gap-2">
                                <button onClick={() => updateServiceMut.mutate({ id: s.id, data: editServiceForm })} disabled={updateServiceMut.isPending}
                                  className="flex-1 py-1.5 rounded-lg text-xs font-semibold" style={{ background: accent, color: 'var(--bg)' }}>
                                  {updateServiceMut.isPending ? 'Salvando...' : 'Salvar'}
                                </button>
                                <button onClick={() => setEditingServiceId(null)} className="px-3 py-1.5 rounded-lg text-xs" style={{ color: 'var(--text-muted)' }}><X size={14} /></button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center gap-3">
                              <div className="relative flex-shrink-0">
                                <button onClick={() => setShowIconPicker(showIconPicker === s.id ? null : s.id)}
                                  className="w-11 h-11 rounded-lg flex items-center justify-center text-lg transition-all hover:scale-105"
                                  style={{ background: `${accent}15`, border: `1px solid ${accent}20` }}>
                                  {s.imageUrl && !serviceIcons[s.id] ? (
                                    <img src={s.imageUrl} alt="" className="w-full h-full rounded-lg object-cover" />
                                  ) : (<span>{serviceIcons[s.id] || getServiceIcon(s.name)}</span>)}
                                </button>
                                <AnimatePresence>
                                  {showIconPicker === s.id && (
                                    <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}
                                      className="absolute top-12 left-0 z-20 p-2 rounded-xl shadow-xl"
                                      style={{ background: '#1a1a1a', border: '1px solid rgba(255,255,255,0.1)', width: 200 }}>
                                      <div className="grid grid-cols-6 gap-1 mb-2">
                                        {AVAILABLE_ICONS.map(icon => (
                                          <button key={icon} onClick={() => { setServiceIcons(prev => ({ ...prev, [s.id]: icon })); setShowIconPicker(null); }}
                                            className="w-7 h-7 rounded flex items-center justify-center text-sm hover:scale-110 transition-all"
                                            style={{ background: 'rgba(255,255,255,0.05)' }}>{icon}</button>
                                        ))}
                                      </div>
                                      <label className="flex items-center gap-1 cursor-pointer text-[9px] font-medium px-2 py-1.5 rounded-lg w-full transition-all hover:bg-white/5"
                                        style={{ color: 'var(--text-muted)', border: '1px dashed rgba(255,255,255,0.1)' }}>
                                        <Upload size={10} /> Enviar imagem do PC
                                        <input type="file" accept="image/*" className="hidden" onChange={e => {
                                          const file = e.target.files?.[0];
                                          if (file) { servicePhotoMut.mutate({ id: s.id, file }); setShowIconPicker(null); }
                                        }} />
                                      </label>
                                    </motion.div>
                                  )}
                                </AnimatePresence>
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-semibold truncate" style={{ color: 'var(--text)' }}>{s.name}</p>
                                <p className="text-[10px]" style={{ color: 'var(--text-faint)' }}>R$ {s.price} · {s.durationMinutes} min</p>
                              </div>
                              <div className="flex items-center gap-0.5">
                                <div className="flex flex-col -my-1">
                                  <button onClick={() => moveService(s.id, -1)} disabled={idx === 0}
                                    className="p-0.5 rounded transition-all hover:bg-white/5 disabled:opacity-20" style={{ color: 'var(--text-muted)' }}><ChevronUp size={12} /></button>
                                  <button onClick={() => moveService(s.id, 1)} disabled={idx === sortedServices.length - 1}
                                    className="p-0.5 rounded transition-all hover:bg-white/5 disabled:opacity-20" style={{ color: 'var(--text-muted)' }}><ChevronDown size={12} /></button>
                                </div>
                                <button onClick={() => { setEditingServiceId(s.id); setEditServiceForm({ name: s.name, description: s.description || '', price: s.price, duration: s.durationMinutes, category: (s as any).category || 'Corte' }); }}
                                  className="p-1.5 rounded-lg transition-all hover:bg-white/5" style={{ color: 'var(--text-muted)' }}><Pencil size={13} /></button>
                                <button onClick={() => { if (confirm('Remover este serviço?')) deleteServiceMut.mutate(s.id); }}
                                  className="p-1.5 rounded-lg transition-all hover:bg-red-500/10" style={{ color: '#ef4444' }}><Trash2 size={13} /></button>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                    {profile.services.length === 0 && (
                      <p className="text-[10px] text-center py-4" style={{ color: 'var(--text-faint)' }}>Nenhum serviço cadastrado.</p>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Save button — fixo embaixo */}
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => saveMutation.mutate(editForm)}
            disabled={saveMutation.isPending}
            className="w-full py-3 rounded-xl text-sm font-semibold uppercase tracking-wider transition-all disabled:opacity-50 sticky bottom-0"
            style={{ background: accent, color: 'var(--bg)' }}
          >
            {saveMutation.isPending ? 'Salvando...' : (
              <><Check size={15} className="inline mr-1.5" />Salvar alterações</>
            )}
          </motion.button>
        </motion.div>

        {/* ── PREVIEW PANEL ── */}
        <motion.div
          ref={containerRef}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="flex flex-col items-center w-full overflow-hidden px-4 lg:px-6"
          style={{ position: 'sticky', top: '6rem' }}
        >
          {/* Device Selector */}
          <div className="flex items-center gap-1 bg-white/[0.04] p-1.5 rounded-full border border-white/[0.06] mb-4 backdrop-blur-sm self-center">
            <button
              onClick={() => setPreviewDevice('mobile')}
              className={`p-2.5 rounded-full transition-all cursor-pointer ${previewDevice === 'mobile' ? 'bg-amber-500 text-black shadow-md' : 'text-zinc-500 hover:text-white'}`}
              title="Celular"
            >
              <Smartphone size={14} />
            </button>
            <button
              onClick={() => setPreviewDevice('tablet')}
              className={`p-2.5 rounded-full transition-all cursor-pointer ${previewDevice === 'tablet' ? 'bg-amber-500 text-black shadow-md' : 'text-zinc-500 hover:text-white'}`}
              title="Tablet"
            >
              <Tablet size={14} />
            </button>
            <button
              onClick={() => setPreviewDevice('desktop')}
              className={`p-2.5 rounded-full transition-all cursor-pointer ${previewDevice === 'desktop' ? 'bg-amber-500 text-black shadow-md' : 'text-zinc-500 hover:text-white'}`}
              title="Desktop"
            >
              <Monitor size={14} />
            </button>
          </div>

          <div 
            className="relative flex justify-center items-start overflow-hidden w-full transition-all duration-500"
            style={{ height: (mockup.height + (previewDevice === 'mobile' ? 52 : 16)) * mockup.scale }}
          >
            {/* Phone/Tablet/Desktop Mockup Wrapper */}
            <div
              className="transition-all duration-500 ease-[cubic-bezier(0.23,1,0.32,1)]"
              style={{
                width: mockup.width,
                transform: `scale(${mockup.scale})`,
                transformOrigin: 'top center',
                border: previewDevice === 'mobile' ? '3px solid #222' : previewDevice === 'tablet' ? '8px solid #222' : '4px solid #222',
                borderRadius: previewDevice === 'mobile' ? '36px' : previewDevice === 'tablet' ? '24px' : '12px',
                background: '#000',
                boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
                overflow: 'hidden',
              }}
            >
              {/* Notch */}
              {previewDevice === 'mobile' && (
                <div className="h-7 flex items-center justify-center transition-all duration-300" style={{ background: '#000' }}>
                  <div className="w-20 h-1.5 rounded-full" style={{ background: '#1a1a1a' }} />
                </div>
              )}

              {/* Iframe da página real */}
              <div style={{ height: mockup.height, overflow: 'hidden' }}>
                <iframe
                  ref={iframeRef}
                  key={`preview-${profile.id}`}
                  src={`/b/${profile.id}?preview=1`}
                  title="Preview da página"
                  style={{ width: '100%', height: mockup.height, border: 'none', display: 'block' }}
                  onLoad={sendPreviewUpdate}
                />
              </div>

              {/* Home indicator */}
              {previewDevice === 'mobile' && (
                <div className="h-6 flex items-center justify-center transition-all duration-300" style={{ background: '#000' }}>
                  <div className="w-24 h-1 rounded-full" style={{ background: '#333' }} />
                </div>
              )}
            </div>
          </div>
        </motion.div>
      </div>

      {/* ── MODAL ADICIONAR SERVIÇO ── */}
      <AnimatePresence>
        {addServiceStep !== 'closed' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            onClick={() => { setAddServiceStep('closed'); setShowIconPicker(null); }}
          >
            {/* Backdrop */}
            <div className="absolute inset-0" style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)' }} />

            {/* Modal */}
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              onClick={e => e.stopPropagation()}
              className="relative w-full rounded-2xl overflow-hidden"
              style={{ maxWidth: 480, background: '#111', border: '1px solid rgba(255,255,255,0.08)', boxShadow: '0 25px 80px rgba(0,0,0,0.6)' }}
            >
              {/* Header */}
              <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                <div className="flex items-center gap-2">
                  <Scissors size={16} style={{ color: accent }} />
                  <h3 className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
                    {addServiceStep === 'type' ? 'Adicionar' : addServiceStep === 'pick' ? 'Escolher Serviço' : addServiceStep === 'combo' ? 'Montar Combo' : 'Configurar Serviço'}
                  </h3>
                </div>
                <button
                  onClick={() => { setAddServiceStep('closed'); setShowIconPicker(null); }}
                  className="p-1.5 rounded-lg transition-all hover:bg-white/5"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <X size={16} />
                </button>
              </div>

              {/* Content */}
              <div className="px-5 py-4">
                <AnimatePresence mode="wait">
                  {/* Etapa 0: Serviço ou Combo? */}
                  {addServiceStep === 'type' && (
                    <motion.div
                      key="type"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className="grid grid-cols-2 gap-3"
                    >
                      <button
                        onClick={() => setAddServiceStep('pick')}
                        className="flex flex-col items-center gap-3 p-6 rounded-xl transition-all hover:scale-[1.03]"
                        style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)' }}
                      >
                        <div className="w-14 h-14 rounded-xl flex items-center justify-center text-2xl" style={{ background: `${accent}15` }}>✂️</div>
                        <div>
                          <p className="text-sm font-semibold" style={{ color: 'var(--text)' }}>Serviço</p>
                          <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-faint)' }}>Um serviço individual</p>
                        </div>
                      </button>
                      <button
                        onClick={() => { setComboServices([]); setComboName(''); setAddServiceStep('combo'); }}
                        className="flex flex-col items-center gap-3 p-6 rounded-xl transition-all hover:scale-[1.03]"
                        style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)' }}
                      >
                        <div className="w-14 h-14 rounded-xl flex items-center justify-center text-2xl" style={{ background: `${accent}15` }}>💈</div>
                        <div>
                          <p className="text-sm font-semibold" style={{ color: 'var(--text)' }}>Combo</p>
                          <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-faint)' }}>Combine vários serviços</p>
                        </div>
                      </button>
                    </motion.div>
                  )}

                  {addServiceStep === 'pick' && (
                    <motion.div
                      key="pick"
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                    >
                      <p className="text-xs mb-3" style={{ color: 'var(--text-muted)' }}>Escolha um serviço para adicionar:</p>
                      <div className="grid grid-cols-4 gap-2 mb-3">
                        {SERVICE_TEMPLATES.filter(t => !profile.services.some(s => s.name.toLowerCase() === t.name.toLowerCase())).map(t => (
                          <button
                            key={t.name}
                            onClick={() => {
                              setNewService({ name: t.name, description: '', price: t.price, duration: t.duration, category: t.category, icon: t.icon });
                              setAddServiceStep('form');
                            }}
                            className="flex flex-col items-center gap-1.5 p-3 rounded-xl text-center transition-all hover:scale-[1.04] hover:border-opacity-30"
                            style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}
                          >
                            <span className="text-2xl">{t.icon}</span>
                            <span className="text-[10px] font-medium leading-tight" style={{ color: 'var(--text)' }}>{t.name}</span>
                            <span className="text-[9px]" style={{ color: 'var(--text-faint)' }}>R$ {t.price}</span>
                          </button>
                        ))}
                      </div>
                      <button
                        onClick={() => {
                          setNewService({ name: '', description: '', price: 0, duration: 30, category: 'Corte', icon: '✂️' });
                          setAddServiceStep('form');
                        }}
                        className="w-full py-2.5 rounded-xl text-xs font-medium transition-all hover:bg-white/5"
                        style={{ background: 'rgba(255,255,255,0.02)', border: '1px dashed rgba(255,255,255,0.1)', color: 'var(--text-muted)' }}
                      >
                        + Criar serviço do zero
                      </button>
                      <button
                        onClick={() => setAddServiceStep('type')}
                        className="w-full py-2 rounded-xl text-xs font-medium transition-all hover:bg-white/5 mt-2"
                        style={{ color: 'var(--text-faint)' }}
                      >
                        ← Voltar
                      </button>
                    </motion.div>
                  )}

                  {addServiceStep === 'form' && (
                    <motion.div
                      key="form"
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      className="space-y-3"
                    >
                      {/* Ícone + Nome */}
                      <div className="flex gap-3 items-center">
                        <button
                          onClick={() => setShowIconPicker(showIconPicker === 'new' ? null : 'new')}
                          className="w-14 h-14 rounded-xl flex items-center justify-center text-2xl flex-shrink-0 transition-all hover:scale-105"
                          style={{ background: `${accent}15`, border: `2px solid ${accent}30` }}
                          title="Trocar ícone"
                        >
                          {newService.icon}
                        </button>
                        <div className="flex-1">
                          <input
                            value={newService.name}
                            onChange={e => setNewService(s => ({ ...s, name: e.target.value }))}
                            placeholder="Nome do serviço"
                            className="w-full px-3 py-2 rounded-lg text-sm outline-none"
                            style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)', color: 'var(--text)' }}
                          />
                        </div>
                      </div>

                      {/* Icon picker */}
                      <AnimatePresence>
                        {showIconPicker === 'new' && (
                          <motion.div initial={{ opacity: 0, height: 0, overflow: 'hidden' }} animate={{ opacity: 1, height: 'auto', overflow: 'visible' }} exit={{ opacity: 0, height: 0, overflow: 'hidden' }}>
                            <div className="p-3 rounded-xl" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                              <div className="grid grid-cols-8 gap-1.5 mb-2">
                                {AVAILABLE_ICONS.map(icon => (
                                  <button
                                    key={icon}
                                    onClick={() => { setNewService(s => ({ ...s, icon })); setShowIconPicker(null); }}
                                    className="w-9 h-9 rounded-lg flex items-center justify-center text-lg transition-all hover:scale-110"
                                    style={{ background: newService.icon === icon ? `${accent}25` : 'rgba(255,255,255,0.04)', border: newService.icon === icon ? `1px solid ${accent}` : '1px solid transparent' }}
                                  >
                                    {icon}
                                  </button>
                                ))}
                              </div>
                              <label className="flex items-center justify-center gap-1.5 cursor-pointer text-[10px] font-medium px-3 py-2 rounded-lg w-full transition-all hover:bg-white/5" style={{ color: 'var(--text-muted)', border: '1px dashed rgba(255,255,255,0.1)' }}>
                                <Upload size={12} /> Enviar imagem do PC
                                <input type="file" accept="image/*" className="hidden" onChange={e => {
                                  const file = e.target.files?.[0];
                                  if (file) { toast.success('Imagem será enviada após criar'); setShowIconPicker(null); }
                                }} />
                              </label>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <input
                        value={newService.description}
                        onChange={e => setNewService(s => ({ ...s, description: e.target.value }))}
                        placeholder="Descrição (opcional)"
                        className="w-full px-3 py-2 rounded-lg text-sm outline-none"
                        style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)', color: 'var(--text)' }}
                      />
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-[9px] uppercase tracking-widest mb-1 block" style={{ color: 'var(--text-faint)' }}>Preço (R$)</label>
                          <input
                            type="number"
                            value={newService.price || ''}
                            onChange={e => setNewService(s => ({ ...s, price: Number(e.target.value) }))}
                            placeholder="0"
                            className="w-full px-3 py-2 rounded-lg text-sm outline-none"
                            style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)', color: 'var(--text)' }}
                          />
                        </div>
                        <div>
                          <label className="text-[9px] uppercase tracking-widest mb-1 block" style={{ color: 'var(--text-faint)' }}>Duração (min)</label>
                          <input
                            type="number"
                            value={newService.duration || ''}
                            onChange={e => setNewService(s => ({ ...s, duration: Number(e.target.value) }))}
                            placeholder="30"
                            className="w-full px-3 py-2 rounded-lg text-sm outline-none"
                            style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)', color: 'var(--text)' }}
                          />
                        </div>
                      </div>

                      {/* Ações */}
                      <div className="flex gap-2 pt-2">
                        <button
                          onClick={() => setAddServiceStep('pick')}
                          className="px-4 py-2.5 rounded-xl text-xs font-medium transition-all hover:bg-white/5"
                          style={{ color: 'var(--text-muted)', border: '1px solid rgba(255,255,255,0.06)' }}
                        >
                          ← Voltar
                        </button>
                        <button
                          onClick={() => {
                            if (!newService.name || !newService.price) return toast.error('Nome e preço são obrigatórios');
                            createServiceMut.mutate(newService);
                          }}
                          disabled={createServiceMut.isPending}
                          className="flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all disabled:opacity-50"
                          style={{ background: accent, color: '#000' }}
                        >
                          {createServiceMut.isPending ? 'Criando...' : 'Criar serviço'}
                        </button>
                      </div>
                    </motion.div>
                  )}

                  {/* Etapa Combo: selecionar serviços pra combinar */}
                  {addServiceStep === 'combo' && (
                    <motion.div
                      key="combo"
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      className="space-y-3"
                    >
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Selecione os serviços do combo:</p>
                      <div className="grid grid-cols-3 gap-2">
                        {SERVICE_TEMPLATES.map(t => {
                          const selected = comboServices.some(c => c.name === t.name);
                          return (
                            <button
                              key={t.name}
                              onClick={() => setComboServices(prev => selected ? prev.filter(c => c.name !== t.name) : [...prev, t])}
                              className="flex flex-col items-center gap-1.5 p-3 rounded-xl text-center transition-all hover:scale-[1.03]"
                              style={{
                                background: selected ? `${accent}15` : 'rgba(255,255,255,0.03)',
                                border: selected ? `2px solid ${accent}` : '1px solid rgba(255,255,255,0.06)',
                              }}
                            >
                              <span className="text-xl">{t.icon}</span>
                              <span className="text-[10px] font-medium leading-tight" style={{ color: 'var(--text)' }}>{t.name}</span>
                              {selected && <Check size={12} style={{ color: accent }} />}
                            </button>
                          );
                        })}
                      </div>

                      {comboServices.length >= 2 && (
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-2 pt-2" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                          <p className="text-[10px] font-medium" style={{ color: 'var(--text-faint)' }}>
                            Combo: {comboServices.map(c => c.icon).join(' + ')}
                          </p>
                          <input
                            value={comboName}
                            onChange={e => setComboName(e.target.value)}
                            placeholder={comboServices.map(c => c.name.split(' ')[0]).join(' + ')}
                            className="w-full px-3 py-2 rounded-lg text-sm outline-none"
                            style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)', color: 'var(--text)' }}
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="text-[9px] uppercase tracking-widest mb-1 block" style={{ color: 'var(--text-faint)' }}>Preço combo (R$)</label>
                              <input
                                type="number"
                                defaultValue={Math.round(comboServices.reduce((s, c) => s + c.price, 0) * 0.85)}
                                id="combo-price"
                                className="w-full px-3 py-2 rounded-lg text-sm outline-none"
                                style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)', color: 'var(--text)' }}
                              />
                            </div>
                            <div>
                              <label className="text-[9px] uppercase tracking-widest mb-1 block" style={{ color: 'var(--text-faint)' }}>Duração (min)</label>
                              <input
                                type="number"
                                defaultValue={comboServices.reduce((s, c) => s + c.duration, 0)}
                                id="combo-duration"
                                className="w-full px-3 py-2 rounded-lg text-sm outline-none"
                                style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)', color: 'var(--text)' }}
                              />
                            </div>
                          </div>
                          <p className="text-[9px]" style={{ color: 'var(--text-faint)' }}>
                            Avulso: R$ {comboServices.reduce((s, c) => s + c.price, 0)} → Combo com desconto
                          </p>
                        </motion.div>
                      )}

                      <div className="flex gap-2 pt-2">
                        <button
                          onClick={() => setAddServiceStep('type')}
                          className="px-4 py-2.5 rounded-xl text-xs font-medium transition-all hover:bg-white/5"
                          style={{ color: 'var(--text-muted)', border: '1px solid rgba(255,255,255,0.06)' }}
                        >
                          ← Voltar
                        </button>
                        <button
                          onClick={() => {
                            if (comboServices.length < 2) return toast.error('Selecione pelo menos 2 serviços');
                            const name = comboName || comboServices.map(c => c.name.split(' ')[0]).join(' + ');
                            const priceEl = document.getElementById('combo-price') as HTMLInputElement;
                            const durationEl = document.getElementById('combo-duration') as HTMLInputElement;
                            createServiceMut.mutate({
                              name,
                              description: `Combo: ${comboServices.map(c => c.name).join(', ')}`,
                              price: Number(priceEl?.value) || 0,
                              duration: Number(durationEl?.value) || 0,
                              category: 'Combo',
                              icon: '💈',
                            });
                          }}
                          disabled={comboServices.length < 2 || createServiceMut.isPending}
                          className="flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all disabled:opacity-50"
                          style={{ background: accent, color: '#000' }}
                        >
                          {createServiceMut.isPending ? 'Criando...' : `Criar combo (${comboServices.length} serviços)`}
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function HubHeader({ icon, title, subtitle, onBack }: { icon: React.ReactNode; title: string; subtitle: string; onBack: () => void }) {
  return (
    <div className="flex items-center gap-3 mb-6">
      <button
        onClick={onBack}
        className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 transition-all hover:opacity-80"
        style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}
      >
        <ArrowLeft size={16} style={{ color: 'var(--text)' }} />
      </button>
      <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(77,158,255,0.12)', border: '1px solid rgba(77,158,255,0.22)' }}>
        {icon}
      </div>
      <div>
        <h1 className="text-xl font-bold" style={{ color: 'var(--text)', fontFamily: 'var(--font-display)' }}>{title}</h1>
        <p className="text-xs mt-0.5" style={{ color: 'var(--text-faint)' }}>{subtitle}</p>
      </div>
    </div>
  );
}

function GaleriaTab({ photos, onBack }: { photos: BarberProfile['photos']; onBack: () => void }) {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);

  const uploadMutation = useMutation({
    mutationFn: (file: File) => barbersApi.uploadPhoto(file),
    onSuccess: () => { toast.success('Foto adicionada à galeria!'); qc.invalidateQueries({ queryKey: ['barber-profile-me'] }); },
    onError: () => toast.error('Erro ao subir foto.'),
  });

  const deleteMutation = useMutation({
    mutationFn: (photoId: string) => barbersApi.deletePhoto(photoId),
    onSuccess: () => { toast.success('Foto removida.'); qc.invalidateQueries({ queryKey: ['barber-profile-me'] }); },
    onError: () => toast.error('Erro ao remover foto.'),
  });

  return (
    <div className="w-full max-w-2xl mx-auto px-4 py-6">
      <HubHeader icon={<Image size={18} style={{ color: '#4D9EFF' }} />} title="Galeria" subtitle="Fotos de trabalhos que aparecem na sua página pública" onBack={onBack} />

      <div className="flex items-center justify-between mb-4">
        <p className="text-xs" style={{ color: 'var(--text-faint)' }}>{photos.length} foto{photos.length === 1 ? '' : 's'}</p>
        <button
          onClick={() => fileRef.current?.click()}
          disabled={uploadMutation.isPending}
          className="flex items-center gap-2 text-xs font-bold px-4 py-2.5 rounded-xl transition-all hover:opacity-80 disabled:opacity-50"
          style={{ background: '#4D9EFF', color: '#fff' }}
        >
          {uploadMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : <ImagePlus size={14} />} Adicionar foto
        </button>
        <input
          ref={fileRef} type="file" accept="image/*" className="hidden"
          onChange={e => { const f = e.target.files?.[0]; if (f) uploadMutation.mutate(f); e.target.value = ''; }}
        />
      </div>

      {photos.length === 0 ? (
        <div className="text-center py-14" style={{ color: 'var(--text-faint)' }}>
          <Image className="w-9 h-9 mx-auto mb-3 opacity-30" />
          <p className="text-sm font-medium">Nenhuma foto ainda</p>
          <p className="text-xs mt-1">Adicione fotos dos seus melhores trabalhos pra aparecer na galeria da sua página</p>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {photos.map(photo => (
            <div key={photo.id} className="relative aspect-square rounded-xl overflow-hidden group" style={{ border: '1px solid rgba(255,255,255,0.1)' }}>
              <img src={photo.url} alt="" className="w-full h-full object-cover" />
              <button
                onClick={() => { if (confirm('Remover essa foto?')) deleteMutation.mutate(photo.id); }}
                disabled={deleteMutation.isPending}
                className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity disabled:opacity-50"
                style={{ background: 'rgba(0,0,0,0.7)' }}
              >
                <Trash2 size={13} className="text-white" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function FeedTab({ barberId, onBack }: { barberId: string; onBack: () => void }) {
  const qc = useQueryClient();
  const [caption, setCaption] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const { data: posts = [], isLoading } = useQuery<Post[]>({
    queryKey: ['my-posts', barberId],
    queryFn: () => api.get(`/posts/barber/${barberId}`).then(r => r.data),
    enabled: !!barberId,
  });

  const handlePhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const handlePost = async () => {
    if (!caption.trim() && !photoFile) {
      toast.error('Escreva uma legenda ou adicione uma foto.');
      return;
    }
    setPosting(true);
    try {
      const { data: post } = await api.post('/posts', { caption });
      if (photoFile) {
        const form = new FormData();
        form.append('file', photoFile);
        await api.post(`/posts/${post.id}/photos`, form, { headers: { 'Content-Type': 'multipart/form-data' } });
      }
      toast.success('Publicado no Feed!');
      setCaption('');
      setPhotoFile(null);
      setPhotoPreview(null);
      qc.invalidateQueries({ queryKey: ['my-posts'] });
      qc.invalidateQueries({ queryKey: ['feed'] });
    } catch {
      toast.error('Erro ao publicar. Tente novamente.');
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto px-4 py-6">
      <HubHeader icon={<Newspaper size={18} style={{ color: '#4D9EFF' }} />} title="Feed" subtitle="Poste fotos e novidades pros seus clientes" onBack={onBack} />

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-2xl p-6 mb-5 relative overflow-hidden"
        style={{
          background: 'linear-gradient(135deg, rgba(77,158,255,0.08), rgba(77,158,255,0.05))',
          border: '1px solid rgba(77,158,255,0.15)',
          backdropFilter: 'blur(16px)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06), 0 4px 24px rgba(0,0,0,0.15)',
        }}
      >
        <div className="w-11 h-11 rounded-xl flex items-center justify-center mb-4" style={{ background: 'rgba(77,158,255,0.15)' }}>
          <Newspaper size={20} style={{ color: '#4D9EFF' }} />
        </div>
        <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: '#4D9EFF' }}>Nova publicação</p>
        <p className="text-sm mb-4" style={{ color: 'var(--text-muted)' }}>Poste fotos, promoções e novidades pro seu Feed</p>

        {photoPreview && (
          <div className="relative mb-3 rounded-xl overflow-hidden aspect-video" style={{ background: 'var(--bg3)' }}>
            <img src={photoPreview} alt="" className="w-full h-full object-cover" />
            <button
              onClick={() => { setPhotoFile(null); setPhotoPreview(null); }}
              className="absolute top-2 right-2 w-7 h-7 rounded-full flex items-center justify-center transition-colors"
              style={{ background: 'rgba(0,0,0,0.6)', color: '#fff' }}
            >
              <X size={14} />
            </button>
          </div>
        )}

        <textarea
          value={caption}
          onChange={e => setCaption(e.target.value)}
          placeholder="Escreva sobre o corte, promoção ou novidade..."
          rows={3}
          className="w-full px-4 py-3 rounded-xl outline-none resize-none text-sm mb-3"
          style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: 'var(--text)' }}
        />

        <div className="flex items-center justify-between gap-3">
          <button
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-2 text-xs font-bold px-3 py-2.5 rounded-xl transition-all hover:opacity-80"
            style={{ color: 'var(--text)', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}
          >
            <ImagePlus size={14} /> Adicionar foto
          </button>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handlePhoto} />

          <button
            onClick={handlePost}
            disabled={posting}
            className="flex items-center gap-2 text-xs font-black uppercase tracking-widest px-5 py-2.5 rounded-xl transition-all hover:opacity-90 disabled:opacity-50"
            style={{ background: '#4D9EFF', color: '#fff' }}
          >
            {posting ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />} Publicar
          </button>
        </div>
      </motion.div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2].map(i => <div key={i} className="h-28 rounded-2xl animate-pulse" style={{ background: 'rgba(255,255,255,0.03)' }} />)}
        </div>
      ) : posts.length === 0 ? (
        <div className="text-center py-14" style={{ color: 'var(--text-faint)' }}>
          <Newspaper className="w-9 h-9 mx-auto mb-3 opacity-30" />
          <p className="text-sm font-medium">Nenhuma publicação ainda</p>
          <p className="text-xs mt-1">Publique fotos e novidades para aparecer no Feed</p>
        </div>
      ) : (
        <div className="space-y-3">
          {posts.map(post => (
            <div key={post.id} className="rounded-2xl overflow-hidden" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', backdropFilter: 'blur(12px)' }}>
              {post.photoUrls?.length > 0 && (
                <img src={post.photoUrls[0]} alt="" className="w-full aspect-video object-cover" />
              )}
              <div className="p-4">
                {post.caption && <p className="text-sm" style={{ color: 'var(--text-muted)' }}>{post.caption}</p>}
                <div className="flex items-center gap-4 mt-3 text-xs" style={{ color: 'var(--text-faint)' }}>
                  <span className="flex items-center gap-1"><Heart size={12} /> {post.likesCount}</span>
                  <span className="flex items-center gap-1"><MessageSquare size={12} /> {post.commentsCount}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const PRODUCT_CATEGORIES = [
  { id: 'Cuidados', label: 'Cuidados' },
  { id: 'Ferramentas', label: 'Ferramentas' },
  { id: 'Acessorios', label: 'Acessórios' },
  { id: 'Outros', label: 'Outros' },
];

const emptyProductForm = { name: '', description: '', price: '', category: 'Cuidados', stock: '1', isFeatured: false, listInCentralStore: false, image: null as File | null };

type ProductKitItem = { name: string; description: string; price: number; category: string; stock: number; image: string };
type ProductKit = { id: string; label: string; tagline: string; items: ProductKitItem[] };

const PRODUCT_KITS: ProductKit[] = [
  {
    id: 'essencial',
    label: 'Essencial',
    tagline: '3 produtos pra começar',
    items: [
      { name: 'Pomada Modeladora', description: 'Fixação forte com acabamento fosco.', price: 39.9, category: 'Cuidados', stock: 10, image: '/product_pomada.jpg' },
      { name: 'Shampoo Anticaspa', description: 'Limpeza profunda e refrescante.', price: 34.9, category: 'Cuidados', stock: 10, image: '/product_shampoo.jpg' },
      { name: 'Óleo para Barba', description: 'Hidrata e amacia os fios.', price: 44.9, category: 'Cuidados', stock: 10, image: '/product_oleo_barba.png' },
    ],
  },
  {
    id: 'completo',
    label: 'Completo',
    tagline: '5 produtos, linha inteira',
    items: [
      { name: 'Pomada Modeladora', description: 'Fixação forte com acabamento fosco.', price: 39.9, category: 'Cuidados', stock: 10, image: '/product_pomada.jpg' },
      { name: 'Cera Finalizadora', description: 'Textura e brilho natural.', price: 32.9, category: 'Cuidados', stock: 10, image: '/product_cera.jpg' },
      { name: 'Óleo Hidratante', description: 'Nutre o couro cabeludo e a pele.', price: 42.9, category: 'Cuidados', stock: 10, image: '/product_oleo.jpg' },
      { name: 'Balm Pós-Barba', description: 'Acalma e hidrata após o corte.', price: 36.9, category: 'Cuidados', stock: 10, image: '/product_balm.jpg' },
      { name: 'Shampoo Anticaspa', description: 'Limpeza profunda e refrescante.', price: 34.9, category: 'Cuidados', stock: 10, image: '/product_shampoo.jpg' },
    ],
  },
  {
    id: 'premium',
    label: 'Premium',
    tagline: 'Kit completo + individuais',
    items: [
      { name: 'Kit Completo Barba & Cabelo', description: 'O combo mais vendido da barbearia.', price: 129.9, category: 'Cuidados', stock: 5, image: '/product_kit.jpg' },
      { name: 'Pomada Modeladora', description: 'Fixação forte com acabamento fosco.', price: 39.9, category: 'Cuidados', stock: 10, image: '/product_pomada.jpg' },
      { name: 'Óleo para Barba', description: 'Hidrata e amacia os fios.', price: 44.9, category: 'Cuidados', stock: 10, image: '/product_oleo_barba.png' },
      { name: 'Cera Finalizadora', description: 'Textura e brilho natural.', price: 32.9, category: 'Cuidados', stock: 10, image: '/product_cera.jpg' },
    ],
  },
];

async function urlToFile(url: string, name: string): Promise<File> {
  const res = await fetch(url);
  const blob = await res.blob();
  return new File([blob], name, { type: blob.type || 'image/jpeg' });
}

function LojaTab({ barberId, onBack }: { barberId: string; onBack: () => void }) {
  const qc = useQueryClient();
  const link = `${window.location.origin}/loja?ref=${barberId}`;
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MyProductItem | null>(null);
  const [form, setForm] = useState(emptyProductForm);
  const [preview, setPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [applyingKit, setApplyingKit] = useState<string | null>(null);

  const { data: products, isLoading } = useQuery<MyProductItem[]>({
    queryKey: ['my-products'],
    queryFn: () => myProductsApi.getMine(),
  });

  const copyLink = () => {
    navigator.clipboard.writeText(link);
    toast.success('Link copiado!');
  };

  const applyKit = async (kit: ProductKit) => {
    setApplyingKit(kit.id);
    try {
      for (const item of kit.items) {
        const file = await urlToFile(item.image, item.name);
        await myProductsApi.create({
          name: item.name, description: item.description, price: item.price,
          category: item.category, stock: item.stock, image: file,
        });
      }
      toast.success(`Loja "${kit.label}" montada!`);
      qc.invalidateQueries({ queryKey: ['my-products'] });
    } catch {
      toast.error('Erro ao montar a loja. Tente novamente.');
    } finally {
      setApplyingKit(null);
    }
  };

  const openCreate = () => {
    setForm(emptyProductForm);
    setPreview(null);
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (p: MyProductItem) => {
    setForm({ name: p.name, description: p.description || '', price: String(p.price), category: p.category, stock: String(p.stock), isFeatured: p.isFeatured, listInCentralStore: p.listInCentralStore, image: null });
    setPreview(p.imageUrl || null);
    setEditing(p);
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim() || undefined,
        price: Number(form.price) || 0,
        category: form.category,
        stock: Number(form.stock) || 0,
        listInCentralStore: form.listInCentralStore,
        image: form.image || undefined,
      };
      return editing
        ? myProductsApi.update(editing.id, { ...payload, isFeatured: form.isFeatured })
        : myProductsApi.create(payload);
    },
    onSuccess: () => {
      toast.success(editing ? 'Produto atualizado!' : 'Produto cadastrado!');
      qc.invalidateQueries({ queryKey: ['my-products'] });
      setModalOpen(false);
    },
    onError: () => toast.error('Erro ao salvar produto.'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => myProductsApi.delete(id),
    onSuccess: () => { toast.success('Produto removido.'); qc.invalidateQueries({ queryKey: ['my-products'] }); },
    onError: () => toast.error('Erro ao remover.'),
  });

  return (
    <div className="w-full max-w-2xl mx-auto px-4 py-6">
      <div className="flex items-start justify-between gap-3 mb-6">
        <HubHeader icon={<Store size={18} style={{ color: '#4D9EFF' }} />} title="Loja" subtitle="Produtos à venda da sua barbearia" onBack={onBack} />
        <button
          onClick={openCreate}
          className="flex items-center gap-2 text-xs font-black uppercase tracking-widest px-4 py-2.5 rounded-xl flex-shrink-0 transition-all hover:opacity-90"
          style={{ background: '#4D9EFF', color: '#fff' }}
        >
          <Plus size={14} /> Novo
        </button>
      </div>

      <div className="mb-6">
        <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: 'var(--text-faint)' }}>Lojas prontas</p>
        <p className="text-xs mb-3" style={{ color: 'var(--text-muted)' }}>Não quer montar do zero? Escolha um kit e a loja já sai pronta.</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {PRODUCT_KITS.map(kit => (
            <div key={kit.id} className="rounded-2xl p-4" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', backdropFilter: 'blur(12px)' }}>
              <div className="flex -space-x-2 mb-3">
                {kit.items.slice(0, 3).map((item, i) => (
                  <div key={i} className="w-9 h-9 rounded-full overflow-hidden flex-shrink-0" style={{ border: '2px solid var(--bg2)', zIndex: 3 - i }}>
                    <img src={item.image} alt="" className="w-full h-full object-cover" />
                  </div>
                ))}
              </div>
              <p className="text-sm font-bold mb-0.5" style={{ color: 'var(--text)' }}>{kit.label}</p>
              <p className="text-[11px] mb-3" style={{ color: 'var(--text-faint)' }}>{kit.tagline}</p>
              <button
                onClick={() => applyKit(kit)}
                disabled={applyingKit !== null}
                className="w-full flex items-center justify-center gap-1.5 text-[11px] font-black uppercase tracking-wider px-3 py-2.5 rounded-lg transition-all hover:opacity-90 disabled:opacity-50"
                style={{ background: 'rgba(77,158,255,0.15)', color: '#4D9EFF', border: '1px solid rgba(77,158,255,0.3)' }}
              >
                {applyingKit === kit.id ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
                {applyingKit === kit.id ? 'Montando...' : 'Usar esse kit'}
              </button>
            </div>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-16"><Loader2 className="animate-spin" size={24} style={{ color: 'var(--text-faint)' }} /></div>
      ) : !products?.length ? (
        <div className="rounded-2xl p-10 text-center" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', backdropFilter: 'blur(12px)' }}>
          <Store size={28} className="mx-auto mb-3" style={{ color: 'var(--text-faint)' }} />
          <p className="text-sm font-semibold" style={{ color: 'var(--text)' }}>Nenhum produto cadastrado</p>
          <p className="text-xs mt-1 mb-4" style={{ color: 'var(--text-faint)' }}>Escolha um kit acima ou cadastre manualmente</p>
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-widest px-5 py-2.5 rounded-xl transition-all hover:opacity-90"
            style={{ background: '#4D9EFF', color: '#fff' }}
          >
            <Plus size={14} /> Cadastrar Produto
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {products.map(p => (
            <motion.div key={p.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
              className="rounded-2xl p-3 flex items-center gap-3" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', backdropFilter: 'blur(12px)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06), 0 4px 16px rgba(0,0,0,0.2)' }}>
              <div className="w-14 h-14 rounded-xl overflow-hidden flex-shrink-0 flex items-center justify-center" style={{ background: 'var(--bg3)' }}>
                {p.imageUrl ? <img src={p.imageUrl} alt={p.name} className="w-full h-full object-cover" /> : <Store size={18} style={{ color: 'var(--text-faint)' }} />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-sm font-bold truncate" style={{ color: 'var(--text)' }}>{p.name}</p>
                  {p.listInCentralStore && (
                    <span className="text-[8px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded flex-shrink-0" style={{ background: 'rgba(77,158,255,0.15)', color: '#4D9EFF' }}>Central</span>
                  )}
                </div>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-faint)' }}>{p.category} · {p.stock} em estoque</p>
              </div>
              <p className="text-sm font-black flex-shrink-0" style={{ color: '#4D9EFF' }}>R$ {p.price.toFixed(2)}</p>
              <button onClick={() => openEdit(p)} className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', color: 'var(--text-faint)' }}>
                <Pencil size={14} />
              </button>
              <button onClick={() => { if (confirm(`Remover ${p.name}?`)) deleteMutation.mutate(p.id); }} disabled={deleteMutation.isPending}
                className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', color: 'var(--text-faint)' }}>
                <Trash2 size={14} />
              </button>
            </motion.div>
          ))}
        </div>
      )}

      <div className="rounded-2xl p-4 mt-6" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', backdropFilter: 'blur(12px)' }}>
        <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: 'var(--text-faint)' }}>Loja central Flow</p>
        <p className="text-xs mb-3" style={{ color: 'var(--text-muted)' }}>Também é possível indicar a loja central e ganhar comissão nas vendas.</p>
        <div className="flex items-center gap-2">
          <div className="flex-1 px-3 py-2 rounded-lg text-[11px] truncate" style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', color: 'var(--text-muted)' }}>
            {link}
          </div>
          <button onClick={copyLink} className="p-2 rounded-lg flex-shrink-0 transition-colors" style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', color: 'var(--text-muted)' }}>
            <Copy size={13} />
          </button>
        </div>
      </div>

      {/* MODAL */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 glass-modal-backdrop z-[150] flex items-center justify-center p-4" onClick={() => setModalOpen(false)}>
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-sm glass-modal rounded-[24px] flex flex-col overflow-hidden max-h-[90vh]"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-center justify-between p-5 border-b border-white/[0.04] flex-shrink-0">
                <h2 className="text-base font-bold" style={{ color: 'var(--text)' }}>{editing ? 'Editar Produto' : 'Novo Produto'}</h2>
                <button onClick={() => setModalOpen(false)} className="w-8 h-8 flex items-center justify-center rounded-full bg-white/[0.04] text-zinc-400 hover:text-white border border-white/[0.06]">
                  <X size={14} />
                </button>
              </div>

              <div className="p-5 space-y-4 overflow-y-auto">
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="relative w-20 h-20 rounded-2xl overflow-hidden bg-zinc-900 border-2 border-dashed border-white/[0.12] flex items-center justify-center hover:border-[#4D9EFF]/50 transition-colors"
                  >
                    {preview ? <img src={preview} alt="" className="w-full h-full object-cover" /> : <Camera size={20} className="text-zinc-600" />}
                  </button>
                  <input
                    ref={fileInputRef} type="file" accept="image/*" className="hidden"
                    onChange={e => { const f = e.target.files?.[0]; if (f) { setForm(d => ({ ...d, image: f })); setPreview(URL.createObjectURL(f)); } }}
                  />
                </div>

                <div>
                  <label className="text-[10px] uppercase tracking-widest font-black mb-2 block" style={{ color: 'var(--text-faint)' }}>Nome</label>
                  <input
                    value={form.name}
                    onChange={e => setForm(d => ({ ...d, name: e.target.value }))}
                    placeholder="Ex: Pomada Modeladora"
                    className="w-full rounded-xl px-4 py-3 text-sm outline-none transition-colors"
                    style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', color: 'var(--text)' }}
                  />
                </div>

                <div>
                  <label className="text-[10px] uppercase tracking-widest font-black mb-2 block" style={{ color: 'var(--text-faint)' }}>Descrição (opcional)</label>
                  <textarea
                    value={form.description}
                    onChange={e => setForm(d => ({ ...d, description: e.target.value }))}
                    rows={2}
                    className="w-full rounded-xl px-4 py-3 text-sm outline-none resize-none transition-colors"
                    style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', color: 'var(--text)' }}
                  />
                </div>

                <div className="flex gap-3">
                  <div className="flex-1">
                    <label className="text-[10px] uppercase tracking-widest font-black mb-2 block" style={{ color: 'var(--text-faint)' }}>Preço</label>
                    <input
                      value={form.price}
                      onChange={e => setForm(d => ({ ...d, price: e.target.value }))}
                      placeholder="0.00" type="number" step="0.01"
                      className="w-full rounded-xl px-4 py-3 text-sm outline-none transition-colors"
                      style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', color: 'var(--text)' }}
                    />
                  </div>
                  <div className="flex-1">
                    <label className="text-[10px] uppercase tracking-widest font-black mb-2 block" style={{ color: 'var(--text-faint)' }}>Estoque</label>
                    <input
                      value={form.stock}
                      onChange={e => setForm(d => ({ ...d, stock: e.target.value }))}
                      placeholder="1" type="number"
                      className="w-full rounded-xl px-4 py-3 text-sm outline-none transition-colors"
                      style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', color: 'var(--text)' }}
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] uppercase tracking-widest font-black mb-2 block" style={{ color: 'var(--text-faint)' }}>Categoria</label>
                  <div className="flex gap-1.5 flex-wrap">
                    {PRODUCT_CATEGORIES.map(c => (
                      <button
                        key={c.id}
                        onClick={() => setForm(d => ({ ...d, category: c.id }))}
                        className="px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all"
                        style={{
                          background: form.category === c.id ? 'rgba(77,158,255,0.15)' : 'rgba(255,255,255,0.03)',
                          color: form.category === c.id ? '#4D9EFF' : 'var(--text-faint)',
                          border: `1px solid ${form.category === c.id ? 'rgba(77,158,255,0.3)' : 'rgba(255,255,255,0.06)'}`,
                        }}
                      >
                        {c.label}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setForm(d => ({ ...d, listInCentralStore: !d.listInCentralStore }))}
                  className="w-full flex items-center justify-between gap-3 p-3 rounded-xl text-left transition-all"
                  style={{ background: form.listInCentralStore ? 'rgba(77,158,255,0.1)' : 'rgba(255,255,255,0.03)', border: `1px solid ${form.listInCentralStore ? 'rgba(77,158,255,0.3)' : 'rgba(255,255,255,0.08)'}` }}
                >
                  <div>
                    <p className="text-xs font-bold" style={{ color: 'var(--text)' }}>Também na loja central Flow</p>
                    <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-faint)' }}>Alcança mais clientes fora da sua página</p>
                  </div>
                  <div className="w-9 h-5 rounded-full flex-shrink-0 relative transition-colors" style={{ background: form.listInCentralStore ? '#4D9EFF' : 'rgba(255,255,255,0.15)' }}>
                    <div className="w-4 h-4 rounded-full bg-white absolute top-0.5 transition-all" style={{ left: form.listInCentralStore ? '18px' : '2px' }} />
                  </div>
                </button>
              </div>

              <div className="p-5 border-t border-white/[0.04] flex-shrink-0">
                <button
                  disabled={!form.name.trim() || !form.price || saveMutation.isPending}
                  onClick={() => saveMutation.mutate()}
                  className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all disabled:opacity-40"
                  style={{ background: '#4D9EFF', color: '#fff' }}
                >
                  {saveMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : editing ? 'Salvar Alterações' : 'Cadastrar Produto'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
