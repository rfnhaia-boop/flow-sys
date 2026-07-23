"use client";

import { useState, useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { GlassButton } from '../components/ui/glass-button';
import toast from 'react-hot-toast';
import StackedPanels from '../components/ui/stacked-panels';

gsap.registerPlugin(ScrollTrigger);
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Scissors, 
  Calendar, 
  Sparkles, 
  Star, 
  Check, 
  ArrowRight, 
  Zap, 
  Layers,
  ArrowUpRight,
  Clock,
  MapPin,
  Heart,
  TrendingUp,
  UserCheck,
  ShieldCheck,
  CheckCircle,
  Smartphone,
  ChevronRight,
  Award,
  ChevronDown,
  DollarSign,
  Users,
  CalendarCheck,
  SmartphoneNfc,
  Tablet,
  Monitor
} from 'lucide-react';

type NichoId = 'newflow' | 'barbearia' | 'clinica' | 'gastronomia' | 'beleza';

interface NichoConfig {
  id: NichoId;
  name: string;
  emoji: string;
  tagline: string;
  description: string;
  glowClass: string;
  borderColor: string;
  textColor: string;
  accentColor: string;
  providerName: string;
  providerTitle: string;
}

const NICHOS: Record<NichoId, NichoConfig> = {
  newflow: {
    id: 'newflow',
    name: 'NewFlow Hub',
    emoji: '⚡',
    tagline: 'O ecossistema de gestão e fidelidade local.',
    description: 'Centralize sua agenda online e retenha clientes com o Fidelix, nossa ferramenta 3D de recompensas.',
    glowClass: 'from-violet-600/20 via-fuchsia-600/10 to-indigo-600/20',
    borderColor: 'border-violet-500/20',
    textColor: 'text-violet-400',
    accentColor: '#8b5cf6',
    providerName: 'Seu Negócio',
    providerTitle: 'Hub de Ferramentas'
  },
  barbearia: {
    id: 'barbearia',
    name: 'Barbearia',
    emoji: '💈',
    tagline: 'Agendamentos de elite e fidelidade premium.',
    description: 'Reduza horários vagos, controle as comissões dos barbeiros e ofereça cartões fidelidade digitais de luxo.',
    glowClass: 'from-amber-600/20 via-zinc-800/10 to-red-800/15',
    borderColor: 'border-amber-500/20',
    textColor: 'text-amber-400',
    accentColor: '#f59e0b',
    providerName: 'Barbearia Dom Rafael',
    providerTitle: 'Cortes & Barbas Premium'
  },
  clinica: {
    id: 'clinica',
    name: 'Clínica & Saúde',
    emoji: '🦷',
    tagline: 'Consultas sem atrito e cuidado integrado.',
    description: 'Sua agenda médica ou odontológica na nuvem. Ofereça facilidade de agendamento online e lembretes automáticos.',
    glowClass: 'from-cyan-600/20 via-sky-800/10 to-blue-800/15',
    borderColor: 'border-cyan-500/20',
    textColor: 'text-cyan-400',
    accentColor: '#06b6d4',
    providerName: 'Dr. Sorriso Odontologia',
    providerTitle: 'Ortodontia & Estética'
  },
  gastronomia: {
    id: 'gastronomia',
    name: 'Gastronomia',
    emoji: '🍕',
    tagline: 'Reservas de mesas e pedidos sem complicação.',
    description: 'Organize o fluxo do seu restaurante, agende reservas de mesas online e crie programas de fidelização deliciosos.',
    glowClass: 'from-red-600/20 via-orange-800/10 to-amber-700/15',
    borderColor: 'border-red-500/20',
    textColor: 'text-red-400',
    accentColor: '#ef4444',
    providerName: 'Bella Pizza & Cucina',
    providerTitle: 'Pizzaria & Ristorante'
  },
  beleza: {
    id: 'beleza',
    name: 'Salão & Beleza',
    emoji: '💅',
    tagline: 'Gestão de comissões, profissionais e fidelidade.',
    description: 'Sua agenda de manicure, cílios ou cabelo organizada. Otimize os horários e recompense suas clientes fiéis.',
    glowClass: 'from-fuchsia-600/20 via-pink-800/10 to-violet-800/15',
    borderColor: 'border-fuchsia-500/20',
    textColor: 'text-fuchsia-400',
    accentColor: '#d946ef',
    providerName: 'Studio Beauty & Hair',
    providerTitle: 'Estética & Manicure'
  }
};

function MiniConfetes({ active }: { active: boolean }) {
  const [particles, setParticles] = useState<{ id: number; x: number; y: number; color: string; size: number; delay: number }[]>([]);

  useEffect(() => {
    if (!active) {
      setParticles([]);
      return;
    }
    const colors = ['#ffffff', '#f59e0b', '#d946ef', '#06b6d4', '#ef4444', '#10b981'];
    const p = Array.from({ length: 45 }, (_, i) => ({
      id: i,
      x: 25 + Math.random() * 50, 
      y: 25 + Math.random() * 50,
      color: colors[Math.floor(Math.random() * colors.length)],
      size: 3.5 + Math.random() * 5.5,
      delay: Math.random() * 0.4
    }));
    setParticles(p);
  }, [active]);

  if (!active) return null;

  return (
    <div className="absolute inset-0 pointer-events-none z-30 overflow-hidden rounded-3xl">
      {particles.map(p => (
        <motion.div
          key={p.id}
          initial={{ opacity: 1, y: '50%', x: `${p.x}%`, scale: 0 }}
          animate={{ 
            opacity: [1, 1, 0], 
            y: [`50%`, `${p.y - 25}%`, `${p.y + 25}%`], 
            x: [`${p.x}%`, `${p.x + (Math.random() * 24 - 12)}%`],
            scale: [0, 1.3, 0.4]
          }}
          transition={{ duration: 1.4, delay: p.delay, ease: 'easeOut' }}
          className="absolute rounded-full"
          style={{ 
            backgroundColor: p.color, 
            width: p.size, 
            height: p.size,
            left: 0,
            top: 0
          }}
        />
      ))}
    </div>
  );
}

export function HomePage() {
  const navigate = useNavigate();

  // Estados do simulador interativo do Hero
  const [heroSimTab, setHeroSimTab] = useState<'reserva' | 'loja' | 'fidelix'>('reserva');
  const [mockupDevice, setMockupDevice] = useState<'mobile' | 'tablet' | 'desktop'>('mobile');

  const getMockupStyles = () => {
    switch(mockupDevice) {
      case 'mobile':
        return { container: "w-[280px] aspect-[9/19]", rounded: "rounded-[44px]", innerRounded: "rounded-[38px]", showNotch: true };
      case 'tablet':
        return { container: "w-[500px] lg:w-[650px] aspect-[4/3] max-w-[90vw]", rounded: "rounded-[24px]", innerRounded: "rounded-[18px]", showNotch: false };
      case 'desktop':
        return { container: "w-[800px] lg:w-[1000px] aspect-[16/9] max-w-[95vw]", rounded: "rounded-[16px]", innerRounded: "rounded-[10px]", showNotch: false };
    }
  };

  const mockupStyles = getMockupStyles();
  const [heroSimSelectedTime, setHeroSimSelectedTime] = useState<string | null>(null);
  const [heroSimCartCount, setHeroSimCartCount] = useState<number>(0);
  const [heroSimStamps, setHeroSimStamps] = useState<number>(3);
  const [heroSimPixGenerated, setHeroSimPixGenerated] = useState<boolean>(false);
  const [heroSimSuccess, setHeroSimSuccess] = useState<boolean>(false);
  
  // Estados do preloader
  const [isLoadingIntro, setIsLoadingIntro] = useState(true);

  // Estados do simulador de fidelidade
  const [nicho, setNicho] = useState<NichoId>('newflow');
  const [selos, setSelos] = useState(5);
  const [carimbando, setCarimbando] = useState(false);
  const [showConfete, setShowConfete] = useState(false);
  const [agendado, setAgendado] = useState(false);

  // Estados específicos da simulação de barbearia
  const [barberSelectedService, setBarberSelectedService] = useState<string>('degrade');
  const [barberScheduled, setBarberScheduled] = useState(false);
  const [barberSelos, setBarberSelos] = useState(4);
  const [barberCarimbando, setBarberCarimbando] = useState(false);
  const [barberShowConfete, setBarberShowConfete] = useState(false);

  const c = NICHOS[nicho];

  const bgVideoRef = useRef<HTMLVideoElement>(null);
  const introVideoRef = useRef<HTMLVideoElement>(null);
  


  // Forçar autoplay no carregamento
  useEffect(() => {
    if (introVideoRef.current) {
      introVideoRef.current.defaultMuted = true;
      introVideoRef.current.muted = true;
      introVideoRef.current.play().catch(err => console.log("Intro block:", err));
    }
    if (bgVideoRef.current) {
      bgVideoRef.current.defaultMuted = true;
      bgVideoRef.current.muted = true;
      bgVideoRef.current.play().catch(err => console.log("Bg block:", err));
    }
  }, []);

  // Fallback timeout para garantir a exibição do site mesmo sob lentidão ou bloqueios de mídia
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsLoadingIntro(false);
    }, 4500);
    return () => clearTimeout(timer);
  }, []);

  // GSAP Animações de Entrada e ScrollTriggers
  useEffect(() => {
    if (isLoadingIntro) return;

    const heroTl = gsap.timeline({ defaults: { ease: 'power3.out' }, delay: 0.3 });

    heroTl.fromTo('.hero-logo',
      { opacity: 0, scale: 0.8, y: 30 },
      { opacity: 1, scale: 1, y: 0, duration: 1.4, ease: 'power2.out' }
    )
    .fromTo('.hero-tagline',
      { opacity: 0, y: 40 },
      { opacity: 1, y: 0, duration: 0.9 },
      '-=0.5'
    )
    .fromTo('.hero-ctas',
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: 0.6 },
      '-=0.3'
    )
    .fromTo('.hero-split',
      { opacity: 0, y: 30 },
      { opacity: 1, y: 0, duration: 0.7 },
      '-=0.2'
    )
    .fromTo('.hero-phone-reveal',
      { opacity: 0, x: 30 },
      { opacity: 1, x: 0, duration: 1, ease: 'power3.out' },
      '-=0.7'
    )
    .fromTo('.hero-feature-card',
      { y: 25, opacity: 0, scale: 0.95 },
      { y: 0, opacity: 1, scale: 1, duration: 0.5, stagger: 0.12, ease: 'back.out(1.2)' },
      '-=0.4'
    )
    .fromTo('.hero-scroll-indicator',
      { opacity: 0, y: 10 },
      { opacity: 1, y: 0, duration: 0.5 },
      '-=0.2'
    );

    // ScrollTrigger: revelação de seções
    gsap.utils.toArray('.gsap-reveal').forEach((elem: any) => {
      gsap.fromTo(elem,
        { y: 60, opacity: 0, scale: 0.97 },
        {
          y: 0, opacity: 1, scale: 1, duration: 0.85, ease: 'power2.out',
          scrollTrigger: { trigger: elem, start: 'top 85%', toggleActions: 'play none none none' }
        }
      );
    });

    // Contadores progressivos nas métricas
    const metricsTimeline = gsap.timeline({
      scrollTrigger: { trigger: '.metrics-container', start: 'top 85%' }
    });
    const m1 = { val: 0 };
    metricsTimeline.to(m1, { val: 80, duration: 1.8, ease: 'power2.out', onUpdate: () => { const el = document.querySelector('.metric-val-1'); if (el) el.innerHTML = `-${Math.floor(m1.val)}%`; } }, 0);
    const m2 = { val: 0 };
    metricsTimeline.to(m2, { val: 75, duration: 1.8, ease: 'power2.out', onUpdate: () => { const el = document.querySelector('.metric-val-2'); if (el) el.innerHTML = `-${Math.floor(m2.val)}%`; } }, 0.15);
    const m3 = { val: 0 };
    metricsTimeline.to(m3, { val: 35, duration: 1.8, ease: 'power2.out', onUpdate: () => { const el = document.querySelector('.metric-val-3'); if (el) el.innerHTML = `+${Math.floor(m3.val)}%`; } }, 0.3);
    const rev = { val: 0 };
    metricsTimeline.to(rev, { val: 24850, duration: 2.2, ease: 'power2.out', onUpdate: () => { const el = document.querySelector('.revenue-val'); if (el) el.innerHTML = `R$ ${Math.floor(rev.val).toLocaleString('pt-BR')},00`; } }, 0);

    // Floating effects
    gsap.to('.hero-bg-anim', { scale: 1.15, rotation: 1, duration: 30, repeat: -1, yoyo: true, ease: 'sine.inOut' });
    gsap.to('.floating-mockup', { y: -12, duration: 2.8, repeat: -1, yoyo: true, ease: 'sine.inOut' });
    gsap.to('.floating-card', { y: -10, duration: 2.4, repeat: -1, yoyo: true, ease: 'sine.inOut' });
  }, [isLoadingIntro]);

  // Adicionar listeners para tocar os vídeos no primeiro clique/toque caso o navegador barre o autoplay
  useEffect(() => {
    const forcePlay = () => {
      if (introVideoRef.current) {
        introVideoRef.current.play().catch(() => {});
      }
      if (bgVideoRef.current) {
        bgVideoRef.current.play().catch(() => {});
      }
    };
    window.addEventListener('click', forcePlay);
    window.addEventListener('touchstart', forcePlay);
    return () => {
      window.removeEventListener('click', forcePlay);
      window.removeEventListener('touchstart', forcePlay);
    };
  }, []);

  // Efeito 3D do cartão com mouse
  const cardRef = useRef<HTMLDivElement>(null);
  const [rotate, setRotate] = useState({ x: 0, y: 0 });
  const [glare, setGlare] = useState({ x: 50, y: 50, opacity: 0 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    
    const rX = ((mouseY / height) - 0.5) * -16;
    const rY = ((mouseX / width) - 0.5) * 16;
    setRotate({ x: rX, y: rY });

    const gX = (mouseX / width) * 100;
    const gY = (mouseY / height) * 100;
    setGlare({ x: gX, y: gY, opacity: 0.15 });
  };

  const handleMouseLeave = () => {
    setRotate({ x: 0, y: 0 });
    setGlare({ x: 50, y: 50, opacity: 0 });
  };

  // Efeito 3D do cartão com mouse na barbearia
  const barberCardRef = useRef<HTMLDivElement>(null);
  const [barberRotate, setBarberRotate] = useState({ x: 0, y: 0 });
  const [barberGlare, setBarberGlare] = useState({ x: 50, y: 50, opacity: 0 });

  const handleBarberMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!barberCardRef.current) return;
    const rect = barberCardRef.current.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    
    const rX = ((mouseY / height) - 0.5) * -20;
    const rY = ((mouseX / width) - 0.5) * 20;
    setBarberRotate({ x: rX, y: rY });

    const gX = (mouseX / width) * 100;
    const gY = (mouseY / height) * 100;
    setBarberGlare({ x: gX, y: gY, opacity: 0.25 });
  };

  const handleBarberMouseLeave = () => {
    setBarberRotate({ x: 0, y: 0 });
    setBarberGlare({ x: 50, y: 50, opacity: 0 });
  };

  // Simular carimbo
  const handleCarimbar = () => {
    if (selos >= 10 || carimbando) return;
    setCarimbando(true);
    
    setTimeout(() => {
      const novosSelos = selos + 1;
      setSelos(novosSelos);
      setCarimbando(false);

      if (novosSelos === 10) {
        setShowConfete(true);
        setTimeout(() => {
          setShowConfete(false);
          setSelos(0); 
        }, 3000);
      }
    }, 300);
  };

  // Simular carimbo na barbearia
  const handleBarberCarimbar = () => {
    if (barberSelos >= 10 || barberCarimbando) return;
    setBarberCarimbando(true);
    setTimeout(() => {
      const novos = barberSelos + 1;
      setBarberSelos(novos);
      setBarberCarimbando(false);

      if (novos === 10) {
        setBarberShowConfete(true);
        setTimeout(() => {
          setBarberShowConfete(false);
          setBarberSelos(0);
        }, 3000);
      }
    }, 300);
  };

  // Simular agendamento
  const handleAgendar = () => {
    setAgendado(true);
    toastSimulado();
    setTimeout(() => {
      setAgendado(false);
    }, 4000);
  };

  // Simular agendamento na barbearia
  const handleBarberAgendar = () => {
    setBarberScheduled(true);
    toastSimuladoBarber();
    setTimeout(() => {
      setBarberScheduled(false);
    }, 4000);
  };

  const toastSimulado = () => {
    const el = document.createElement('div');
    el.className = 'fixed bottom-5 right-5 bg-zinc-900 border border-emerald-500/20 text-emerald-400 text-sm font-semibold px-5 py-3.5 rounded-xl shadow-2xl z-50 animate-bounce flex items-center gap-2';
    el.innerHTML = `<span>✔</span> Agendamento Realizado com Sucesso!`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3000);
  };

  const toastSimuladoBarber = () => {
    const el = document.createElement('div');
    el.className = 'fixed bottom-5 right-5 bg-zinc-900 border border-amber-500/20 text-amber-400 text-sm font-semibold px-5 py-3.5 rounded-xl shadow-2xl z-50 animate-bounce flex items-center gap-2';
    el.innerHTML = `<span>✔</span> Corte Reservado na Dom Rafael!`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3000);
  };

  const handleSelectNicho = (id: NichoId) => {
    setNicho(id);
    setSelos(id === 'newflow' ? 5 : 6);
    setAgendado(false);
    setShowConfete(false);
  };

  return (
    <div className="relative min-h-screen text-zinc-50 overflow-hidden font-sans">
      
      {/* Base Solid Dark Background */}
      <div className="fixed inset-0 bg-zinc-950 -z-30 pointer-events-none" />

      {/* Grid Pattern overlay de fundo premium */}
      

      {/* 4. Header Fixo */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-zinc-950/40 backdrop-blur-xl border-b border-white/5">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2">
            <img src="/logo-preta-png.png" alt="Flow" className="h-8 select-none" style={{ filter: 'brightness(0.8)' }} />
          </div>
          
          <div className="flex items-center gap-6">
            <a href="/busca" className="text-xs font-bold text-zinc-300 hover:text-white transition uppercase tracking-wider">
              Acessar Busca
            </a>
            <a href="/login" className="text-xs font-bold text-zinc-300 hover:text-white transition uppercase tracking-wider">
              Entrar
            </a>
            
            <a 
              href="/register/barber" 
              style={{ backgroundColor: '#ffffff', color: '#09090b', border: 'none' }}
              className="rounded-xl px-5.5 py-2.5 text-xs font-black transition-all uppercase tracking-wider shadow-lg shadow-white/5 hover:bg-zinc-200"
            >
              Cadastrar Negócio
            </a>
          </div>
        </div>
      </header>

      {/* 5. HERO — com vídeo de fundo local em tela cheia */}
      {!isLoadingIntro && (
        <section className="relative w-full h-[100dvh] overflow-hidden flex items-center justify-center z-10">
          
          {/* Vídeo de fundo do Hero (scrolla junto com a seção) */}
          <div className="absolute inset-0 pointer-events-none -z-10 overflow-hidden bg-zinc-950">
            <img
              src="/hero_background.png"
              alt="Coração do Sistema"
              className="w-full h-full object-cover opacity-[0.55] hero-bg-anim"
            />
            {/* Máscaras de cores e gradientes */}
            <div className="absolute inset-0 bg-zinc-950/20" />
            <div className="absolute inset-0 bg-gradient-to-b from-zinc-950/40 via-transparent to-zinc-950/95" />
          </div>

          {/* Logo Flow centralizado no fundo (Efeito de profundidade premium) */}
          <div className="absolute left-1/2 top-[22%] -translate-x-1/2 -translate-y-1/2 z-0 pointer-events-none hero-flow-reveal flex items-center justify-center w-full max-w-4xl px-6">
            <img
              src="/logo-flow.png"
              alt="Flow"
              className="hero-logo w-[280px] sm:w-[460px] lg:w-[660px] select-none"
              style={{ opacity: 0, filter: 'drop-shadow(0 0 60px rgba(77,158,255,0.15)) drop-shadow(0 0 120px rgba(77,158,255,0.08))' }}
              draggable={false}
            />
          </div>

          {/* Conteúdo do Hero (Layout Split Grid de Alta Performance) */}
          <div className="relative z-10 w-full max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center min-h-[85vh] pt-16">
            
            {/* Coluna Esquerda: Informações e CTAs */}
            <div className="lg:col-span-7 flex flex-col items-center lg:items-start text-center lg:text-left gap-5">

          {/* Ambient glow orbs */}
          <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[400px] rounded-full pointer-events-none"
            style={{ background: 'radial-gradient(ellipse, rgba(77,158,255,0.08) 0%, transparent 70%)', filter: 'blur(60px)' }} />
          <div className="absolute bottom-1/4 right-0 w-[300px] h-[300px] rounded-full pointer-events-none"
            style={{ background: 'radial-gradient(circle, rgba(77,158,255,0.06) 0%, transparent 70%)', filter: 'blur(80px)' }} />



          {/* Tagline */}
          <div className="hero-tagline text-center lg:text-left max-w-2xl" style={{ opacity: 0 }}>
            <h2 className="text-2xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight leading-[1.1] uppercase"
              style={{ textShadow: '0 0 80px rgba(77,158,255,0.15), 0 2px 20px rgba(0,0,0,0.8)' }}>
              Agenda cheia.<br/>
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-violet-400 to-pink-500">Zero faltas.</span><br/>
              Clientes voltando.
            </h2>
            <p className="mt-3 text-sm text-zinc-400 leading-relaxed max-w-lg lg:mx-0 mx-auto">
              O motor de agendamento e fidelidade que trabalha 24h pelo seu negócio local.
            </p>
          </div>

          {/* CTAs */}
                      <div className="hero-ctas flex flex-col sm:flex-row gap-4 justify-center items-center" style={{ opacity: 0 }}>
              <a href="#o-que-e-o-flow" className="btn-magnetic inline-block">
                <GlassButton size="lg" contentClassName="flex items-center gap-2 justify-center">
                  <span>Conhecer o Flow</span>
                  <ArrowRight className="h-4 w-4" />
                </GlassButton>
              </a>
              <a href="/register/barber" className="btn-magnetic inline-block">
                <GlassButton size="lg" style={{ background: 'rgba(255,255,255,0.03)' }}>
                  Registrar Negócio
                </GlassButton>
              </a>
            </div>

          {/* Feature cards — bento glass grid */}
          <div className="hero-split grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 w-full max-w-4xl lg:max-w-none" style={{ opacity: 0 }}>
            {[
              { icon: <Calendar className="w-5 h-5" />, label: 'Agenda Online', desc: 'Reservas 24/7 sem atrito' },
              { icon: <SmartphoneNfc className="w-5 h-5" />, label: 'WhatsApp', desc: 'Lembretes automáticos' },
              { icon: <Award className="w-5 h-5" />, label: 'Fidelidade', desc: 'Cartão digital integrado' },
              { icon: <TrendingUp className="w-5 h-5" />, label: 'Analytics', desc: 'Métricas em tempo real' },
            ].map((f, i) => (
              <div
                key={i}
                className="hero-feature-card group relative p-5 rounded-2xl flex flex-col gap-2.5 transition-all duration-500 cursor-default overflow-hidden border border-white/5"
                style={{
                  background: 'rgba(255, 255, 255, 0.02)',
                  backdropFilter: 'blur(16px)',
                  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.05), 0 4px 20px rgba(0,0,0,0.2)',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = 'translateY(-6px)';
                  e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.15)';
                  e.currentTarget.style.boxShadow = 'inset 0 1px 0 rgba(255, 255, 255, 0.1), 0 12px 30px rgba(0,0,0,0.4)';
                  const glows = e.currentTarget.querySelectorAll('.card-glow');
                  glows.forEach((glow) => {
                    (glow as HTMLElement).style.opacity = '1';
                  });
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'translateY(0)';
                  e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.05)';
                  e.currentTarget.style.boxShadow = 'inset 0 1px 0 rgba(255, 255, 255, 0.05), 0 4px 20px rgba(0,0,0,0.2)';
                  const glows = e.currentTarget.querySelectorAll('.card-glow');
                  glows.forEach((glow) => {
                    (glow as HTMLElement).style.opacity = '0';
                  });
                }}
              >
                {/* Glow de fundo do card */}
                <div 
                  className="card-glow absolute inset-0 -z-10 opacity-0 blur-xl transition-opacity duration-500 rounded-2xl"
                  style={{
                    background: 'radial-gradient(circle at 50% 50%, rgba(139, 92, 246, 0.15) 0%, transparent 70%)',
                    pointerEvents: 'none'
                  }}
                />
                
                {/* Glow de sombra externa no hover */}
                <div 
                  className="card-glow absolute inset-[-1px] -z-20 opacity-0 blur-md transition-opacity duration-500 rounded-2xl"
                  style={{
                    background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.25) 0%, rgba(236, 72, 153, 0.15) 100%)',
                    pointerEvents: 'none'
                  }}
                />

                <div className="w-9 h-9 rounded-xl flex items-center justify-center transition-transform duration-500 group-hover:scale-110"
                  style={{ background: 'rgba(255, 255, 255, 0.04)', color: '#ffffff', border: '1px solid rgba(255, 255, 255, 0.08)' }}>
                  {f.icon}
                </div>
                <div>
                  <h4 className="font-extrabold text-[11px] text-zinc-100 uppercase tracking-wider">{f.label}</h4>
                  <p className="text-[10px] text-zinc-500 leading-snug mt-0.5">{f.desc}</p>
                </div>
              </div>
            ))}
            </div>
          </div>
          <div className={`lg:col-span-5 relative w-full flex items-center justify-center lg:justify-end overflow-visible hero-phone-reveal pt-10 lg:pt-0 ${mockupDevice === 'mobile' ? 'lg:translate-y-[24%]' : 'lg:translate-y-[10%]'}`} style={{ opacity: 0 }}>
            
            {/* Tabs + Phone mockup com sistema real */}
            <div className={`flex flex-col items-center justify-center lg:justify-end w-full transition-all duration-700 ease-in-out ${mockupDevice === 'mobile' ? 'md:flex-row gap-4 md:gap-6' : 'gap-4'} ${mockupDevice !== 'mobile' ? 'lg:-ml-[300px] xl:-ml-[500px]' : ''}`}>
              
              {/* Device Toggle */}
              <div className="flex items-center gap-1 bg-white/[0.04] p-1.5 rounded-full border border-white/[0.06] backdrop-blur-md self-center lg:self-end mb-2">
                 <button onClick={() => setMockupDevice('mobile')} className={`p-2.5 rounded-full transition-all ${mockupDevice === 'mobile' ? 'bg-amber-500 text-black shadow-[0_0_20px_rgba(245,158,11,0.3)]' : 'text-zinc-500 hover:text-white'}`}><Smartphone size={16} /></button>
                 <button onClick={() => setMockupDevice('tablet')} className={`p-2.5 rounded-full transition-all ${mockupDevice === 'tablet' ? 'bg-amber-500 text-black shadow-[0_0_20px_rgba(245,158,11,0.3)]' : 'text-zinc-500 hover:text-white'}`}><Tablet size={16} /></button>
                 <button onClick={() => setMockupDevice('desktop')} className={`p-2.5 rounded-full transition-all ${mockupDevice === 'desktop' ? 'bg-amber-500 text-black shadow-[0_0_20px_rgba(245,158,11,0.3)]' : 'text-zinc-500 hover:text-white'}`}><Monitor size={16} /></button>
              </div>

              {/* Tabs verticais / horizontais */}
              <div className={`flex gap-1 shrink-0 select-none ${mockupDevice === 'mobile' ? 'flex-row md:flex-col' : 'flex-row w-full justify-center lg:justify-end'}`}>
                {[
                  { id: 'reserva', label: 'Booking', hash: '' },
                  { id: 'loja', label: 'Loja', hash: 'produtos' },
                  { id: 'fidelix', label: 'Fidelidade', hash: 'fidelidade' },
                ].map((opt) => {
                  const isActive = heroSimTab === opt.id;
                  return (
                    <button
                      key={opt.id}
                      onClick={() => {
                        setHeroSimTab(opt.id as any);
                        const iframe = document.querySelector('#hero-phone-iframe') as HTMLIFrameElement;
                        if (iframe) {
                          iframe.src = `/b/preview${opt.hash ? '#' + opt.hash : ''}`;
                        }
                      }}
                      className="px-5 py-2.5 rounded-full text-sm font-medium transition-all cursor-pointer border-none bg-transparent text-right"
                      style={isActive
                        ? { background: 'rgba(255,255,255,0.06)', color: '#fff', backdropFilter: 'blur(8px)' }
                        : { color: 'rgba(255,255,255,0.35)' }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {/* Mockup Container */}
              <div className={`relative transition-all duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] ${mockupStyles.container}`}>
                <div className={`glass-panel w-full h-full p-[6px] !${mockupStyles.rounded} overflow-hidden transition-all duration-700`}
                  style={{ boxShadow: '0 30px 80px rgba(0,0,0,0.6), 0 0 40px rgba(77,158,255,0.05)' }}>
                  <div className={`w-full h-full ${mockupStyles.innerRounded} overflow-hidden relative transition-all duration-700`}>
                    {mockupStyles.showNotch && (
                      <div className="absolute top-2 left-1/2 -translate-x-1/2 w-20 h-[18px] bg-black rounded-full z-20" />
                    )}
                    <div className="absolute inset-0 z-10 pointer-events-none"
                      style={{ background: 'linear-gradient(135deg, rgba(255,255,255,0.06) 0%, transparent 40%, transparent 60%, rgba(255,255,255,0.02) 100%)' }} />
                    <iframe
                      id="hero-phone-iframe"
                      src="/b/preview"
                      className="w-full h-full border-none"
                      style={{ borderRadius: mockupStyles.innerRounded.replace('rounded-[', '').replace(']', '') }}
                      title="Flow Preview"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
          {/* Scroll indicator */}
            <div className="hero-scroll-indicator absolute bottom-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 select-none mt-auto" style={{ opacity: 0 }}>
              <span className="text-[9px] font-bold uppercase tracking-[0.25em]" style={{ color: 'var(--text-faint)' }}>Explorar</span>
              <ChevronDown className="w-4 h-4 animate-bounce" style={{ color: 'var(--gold)' }} />
            </div>
          </div>
        </section>
      )}

      {/* 6. SEÇÃO 1: O MOTOR DE AGENDAMENTO */}
      <section id="o-que-e-o-flow" className="relative min-h-[100dvh] flex items-center border-t border-white/5" style={{ background: 'var(--bg)', zIndex: 10 }}>
        <div className="relative max-w-7xl mx-auto px-6 py-16 w-full">
          {/* Ambient glow */}
          <div className="absolute top-1/2 left-0 -translate-y-1/2 w-[500px] h-[500px] rounded-full pointer-events-none"
            style={{ background: 'radial-gradient(circle, rgba(139,92,246,0.07) 0%, transparent 70%)', filter: 'blur(100px)' }} />
          <div className="absolute bottom-0 right-0 w-[300px] h-[300px] rounded-full pointer-events-none"
            style={{ background: 'radial-gradient(circle, rgba(236,72,153,0.05) 0%, transparent 70%)', filter: 'blur(80px)' }} />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <div className="flex flex-col gap-6 gsap-reveal">
              <span className="text-[10px] font-bold tracking-widest uppercase px-3 py-1.5 rounded-full w-fit"
                style={{ color: 'var(--gold)', background: 'var(--gold-soft)', border: '1px solid rgba(77,158,255,0.2)' }}>
                01 / A Ferramenta
              </span>
              <h2 className="text-3xl sm:text-5xl lg:text-6xl font-black text-white tracking-tight leading-[1.05] uppercase"
                style={{ textShadow: '0 0 60px rgba(77,158,255,0.1)' }}>
                O motor que elimina atritos.
              </h2>
              <p className="text-zinc-400 text-base leading-relaxed max-w-lg">
                O <strong style={{ color: 'var(--gold)' }}>Flow</strong> não é apenas uma agenda online; é um assistente ativo para o seu negócio local. Seus clientes fazem reservas em segundos pelo celular, sem baixar apps ou criar cadastros.
              </p>
              <div className="grid grid-cols-2 gap-4 mt-2">
                {[
                  { icon: <Clock className="w-4 h-4" />, title: 'Disponível 24/7', desc: 'Agendamento automático a qualquer hora.' },
                  { icon: <UserCheck className="w-4 h-4" />, title: 'Zero Faltas', desc: 'Confirmações automáticas via WhatsApp.' },
                ].map((card, i) => (
                  <div key={i} className="glass-card p-5 flex flex-col gap-3 cursor-default">
                    <div className="glass-card-glow" />
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center"
                      style={{ background: 'rgba(139,92,246,0.1)', border: '1px solid rgba(139,92,246,0.15)' }}>
                      <span className="text-violet-400">{card.icon}</span>
                    </div>
                    <h4 className="font-extrabold text-[11px] text-zinc-100 uppercase tracking-wider">{card.title}</h4>
                    <p className="text-[10px] text-zinc-500 leading-normal">{card.desc}</p>
                  </div>
                ))}
              </div>

              <div className="mt-2">
                <a href="/register/barber">
                  <GlassButton size="default" contentClassName="flex items-center gap-2">
                    <span>Começar agora</span>
                    <ArrowRight className="h-4 w-4" />
                  </GlassButton>
                </a>
              </div>
            </div>

            {/* Simulador de Agenda — glass panel */}
            <div className="glass-panel p-6 flex flex-col gap-4 gsap-reveal">
              <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded-full bg-white/20" />
                  <div className="w-2.5 h-2.5 rounded-full bg-white/12" />
                  <div className="w-2.5 h-2.5 rounded-full bg-white/6" />
                </div>
                <span className="text-[10px] uppercase tracking-widest font-extrabold text-zinc-500">agenda.flow</span>
              </div>

              <div className="flex flex-col gap-3">
                <span className="text-[10px] uppercase tracking-wider font-extrabold text-zinc-500">Horários Disponíveis</span>
                <div className="grid grid-cols-3 gap-2.5">
                  {['09:00', '10:00', '11:00', '14:00', '15:00', '16:00'].map((time, idx) => (
                    <button
                      key={time}
                      onClick={handleAgendar}
                      className={`glass-time-slot py-3 ${idx === 3 && agendado ? 'active' : ''}`}
                      style={idx === 3 && agendado
                        ? { background: 'linear-gradient(135deg, rgba(139,92,246,0.5) 0%, rgba(236,72,153,0.35) 100%)', borderColor: 'rgba(139,92,246,0.5)', color: '#fff', boxShadow: '0 0 24px rgba(139,92,246,0.25)' }
                        : {}}
                    >
                      {idx === 3 && agendado ? '✔ Reservado' : time}
                    </button>
                  ))}
                </div>
                <p className="text-[10px] text-center italic text-zinc-600">Clique em um horário para simular a reserva.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. SEÇÃO 2: O QUE O FLOW RESOLVE (DASHBOARD MOCKUP DE LUXO) */}
      <section className="relative min-h-[100dvh] flex items-center border-t border-white/5" style={{ background: 'var(--bg)', zIndex: 10 }}>
        <div className="relative max-w-7xl mx-auto px-6 py-16 w-full">
          {/* Ambient glow */}
          <div className="absolute top-1/3 right-0 w-[400px] h-[400px] rounded-full pointer-events-none"
            style={{ background: 'radial-gradient(circle, rgba(16,185,129,0.06) 0%, transparent 70%)', filter: 'blur(100px)' }} />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">

            {/* Visual: Painel de Indicadores — glass panel */}
            <div className="glass-panel p-6 sm:p-8 flex flex-col gap-6 gsap-reveal">
              <div className="flex items-center justify-between border-b pb-4" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded-full bg-violet-500" />
                  <span className="text-[10px] text-zinc-400 uppercase tracking-widest font-extrabold">Painel do Lojista</span>
                </div>
                <span className="text-[10px] text-emerald-400 font-extrabold bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                  <TrendingUp className="w-3 h-3" /> Live
                </span>
              </div>

              {/* Três Cards de Métricas — glass cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 metrics-container">
                {[
                  { label: 'Horários Vazios', cls: 'metric-val-1', color: 'text-red-500', desc: 'Ocupação otimizada.' },
                  { label: 'No-Shows (Faltas)', cls: 'metric-val-2', color: 'text-red-500', desc: 'Com lembrete ativo.' },
                  { label: 'Retorno de Clientes', cls: 'metric-val-3', color: 'text-emerald-400', desc: 'Fidelidade ativa.' },
                ].map((m, i) => (
                  <div key={i} className="glass-card p-4.5 flex flex-col gap-1 cursor-default">
                    <div className="glass-card-glow" />
                    <span className="text-[9px] text-zinc-500 uppercase font-semibold">{m.label}</span>
                    <p className={`text-xl font-black ${m.color} ${m.cls}`}>-0%</p>
                    <p className="text-[9px] text-zinc-500 leading-normal">{m.desc}</p>
                  </div>
                ))}
              </div>

              {/* Painel do Faturamento — glass card */}
              <div className="glass-card p-5 flex items-center justify-between cursor-default gsap-reveal">
                <div className="glass-card-glow" />
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg flex items-center justify-center text-emerald-400"
                    style={{ background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.15)' }}>
                    <DollarSign className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[9px] text-zinc-500 uppercase font-semibold">Faturamento Médio</span>
                    <p className="text-sm font-extrabold text-white"><span className="revenue-val">R$ 0,00</span> <span className="text-[10px] text-emerald-400 font-bold ml-1">+18% este mês</span></p>
                  </div>
                </div>
                <div className="h-6 w-12 rounded bg-white/[0.03] border border-white/5 flex items-center justify-center text-[10px] font-bold text-zinc-500">
                  Gráfico
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-6 gsap-reveal">
              <span className="text-[10px] font-bold tracking-widest uppercase px-3 py-1.5 rounded-full w-fit"
                style={{ color: 'var(--gold)', background: 'var(--gold-soft)', border: '1px solid rgba(77,158,255,0.2)' }}>
                02 / A Solução
              </span>
              <h2 className="text-3xl sm:text-5xl lg:text-6xl font-black text-white tracking-tight leading-[1.05] uppercase"
                style={{ textShadow: '0 0 60px rgba(77,158,255,0.1)' }}>
                O fim das cadeiras vazias.
              </h2>
              <p className="text-zinc-400 text-base leading-relaxed max-w-lg">
                O Flow resolve os maiores gargalos financeiros dos negócios locais. Lembretes automáticos reduzem faltas drasticamente. A lista de espera inteligente preenche qualquer horário cancelado de última hora.
              </p>

              <div className="flex flex-col gap-3 mt-2">
                {[
                  { title: 'Lista de Espera Automatizada', desc: 'Clientes recebem SMS assim que surge uma vaga.' },
                  { title: 'Analytics em Tempo Real', desc: 'Veja o crescimento da sua empresa no dashboard.' },
                ].map((item, i) => (
                  <div key={i} className="flex gap-3 items-start text-sm">
                    <div className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5"
                      style={{ background: 'rgba(139,92,246,0.1)', border: '1px solid rgba(139,92,246,0.15)' }}>
                      <Check className="h-3 w-3 text-violet-400" />
                    </div>
                    <span className="text-zinc-300"><strong className="text-white">{item.title}</strong>: {item.desc}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 8. SEÇÃO 3: A EXPERIÊNCIA (MOCKUP MOBILE COMPLETO) */}
      <section className="relative min-h-[100dvh] flex items-center border-t border-white/5" style={{ background: 'var(--bg)', zIndex: 10 }}>
        <div className="relative max-w-7xl mx-auto px-6 py-16 w-full">
          {/* Ambient glow */}
          <div className="absolute top-1/2 left-1/4 -translate-y-1/2 w-[400px] h-[400px] rounded-full pointer-events-none"
            style={{ background: 'radial-gradient(circle, rgba(139,92,246,0.05) 0%, transparent 70%)', filter: 'blur(100px)' }} />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <div className="flex flex-col gap-6 gsap-reveal">
              <span className="text-[10px] font-bold tracking-widest uppercase px-3 py-1.5 rounded-full w-fit"
                style={{ color: 'var(--gold)', background: 'var(--gold-soft)', border: '1px solid rgba(77,158,255,0.2)' }}>
                03 / Experiência
              </span>
              <h2 className="text-3xl sm:text-5xl lg:text-6xl font-black text-white tracking-tight leading-[1.05] uppercase"
                style={{ textShadow: '0 0 60px rgba(77,158,255,0.1)' }}>
                Agendamento em 3 cliques.
              </h2>
              <p className="text-zinc-400 text-base leading-relaxed max-w-lg">
                Interface 100% otimizada para celulares. Reserva concluída em apenas 3 cliques — sem downloads, sem senhas complexas. Agendamento puro e veloz.
              </p>
              <div className="flex gap-5 items-center mt-2">
                {[
                  { icon: <Smartphone className="w-4 h-4" />, label: 'Interface Otimizada' },
                  { icon: <Sparkles className="w-4 h-4" />, label: 'Reserva em 15s' },
                ].map((tag, i) => (
                  <div key={i} className="glass-card px-4 py-2.5 flex items-center gap-2 cursor-default">
                    <div className="glass-card-glow" />
                    <span className="text-violet-400">{tag.icon}</span>
                    <span className="text-[11px] font-bold text-white uppercase tracking-wider">{tag.label}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Visual: Iframe real do sistema dentro de moldura mobile */}
            <div className="relative flex justify-center p-4 gsap-reveal">
              <div className="relative w-[300px] h-[600px] floating-mockup"
                style={{ perspective: '1000px' }}>
                {/* Moldura glass do celular */}
                <div className="glass-panel w-full h-full p-1.5 relative overflow-hidden"
                  style={{ borderRadius: '42px', borderWidth: '2px' }}>
                  {/* Dynamic Island */}
                  <div className="absolute top-2.5 left-1/2 -translate-x-1/2 w-24 h-4.5 bg-white/5 rounded-full z-20" />
                  {/* Iframe do sistema real */}
                  <iframe
                    src="/b/preview"
                    className="w-full h-full rounded-[36px] border-0"
                    style={{ background: 'var(--bg)', pointerEvents: 'none' }}
                    title="Preview do sistema Flow"
                  />
                </div>
                {/* Reflexo de luz na borda */}
                <div className="absolute inset-0 rounded-[42px] pointer-events-none"
                  style={{ background: 'linear-gradient(135deg, rgba(255,255,255,0.08) 0%, transparent 40%, transparent 60%, rgba(255,255,255,0.03) 100%)' }} />
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* 9.5 SHOWCASE INTERATIVO (Canvas de Portfólio 3D) */}
      <section className="relative w-full min-h-[100dvh] flex items-center justify-center overflow-hidden border-t border-white/5" style={{ background: 'var(--bg)', zIndex: 10 }}>
        {/* Grid pattern sutil */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none -z-10" />

        <div className="relative z-10 max-w-7xl mx-auto px-6 py-16 w-full">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">

            <div className="lg:col-span-5 flex flex-col gap-6 text-left gsap-reveal">
              <span className="text-[10px] font-bold tracking-widest uppercase px-3 py-1.5 rounded-full w-fit"
                style={{ color: 'var(--gold)', background: 'var(--gold-soft)', border: '1px solid rgba(77,158,255,0.2)' }}>
                04 / Experiência Visual
              </span>
              <h2 className="text-3xl sm:text-5xl lg:text-6xl font-black text-white tracking-tight leading-[1.05] uppercase"
                style={{ textShadow: '0 0 60px rgba(77,158,255,0.1)' }}>
                Estética<br/>
                Premium e<br/>
                Conectada.
              </h2>
              <p className="text-zinc-400 text-base leading-relaxed max-w-lg">
                Painéis interativos 3D que demonstram a flexibilidade visual do ecossistema <strong className="text-white">Flow</strong>.
                Cada carta representa uma interface sob medida para negócios de alto padrão.
              </p>

              <div className="flex flex-col gap-3 mt-2">
                {[
                  { title: 'Branding Exclusivo', desc: 'Identidades visuais marcantes com glows e layouts impecáveis.' },
                  { title: 'Integrações Robustas', desc: 'Automações de reservas, lojas e programas de fidelidade.' }
                ].map((item, i) => (
                  <div key={i} className="flex gap-3 items-start text-sm">
                    <div className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5"
                      style={{ background: 'rgba(139,92,246,0.1)', border: '1px solid rgba(139,92,246,0.15)' }}>
                      <Check className="h-3 w-3 text-violet-400" />
                    </div>
                    <span className="text-zinc-300"><strong className="text-white">{item.title}</strong>: {item.desc}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 w-full h-[600px] relative gsap-reveal flex flex-col items-center justify-center">
              <div className="w-full h-[520px] relative">
                <StackedPanels />
              </div>
              <p className="text-[10px] tracking-widest uppercase text-zinc-600 font-mono select-none mt-4 animate-pulse">
                Passe o cursor sobre os painéis para interagir
              </p>
            </div>

          </div>
        </div>
      </section>

      {/* 9. SEÇÃO 5: HUB DE FERRAMENTAS (FIDELIX 3D COM PRECISÃO) */}
      <section className="relative min-h-[100dvh] flex items-center border-t border-white/5" style={{ background: 'var(--bg)', zIndex: 10 }}>
        <div className="relative max-w-7xl mx-auto px-6 py-16 w-full">
          {/* Ambient glow */}
          <div className="absolute top-1/2 left-0 -translate-y-1/2 w-[400px] h-[400px] rounded-full pointer-events-none"
            style={{ background: 'radial-gradient(circle, rgba(139,92,246,0.06) 0%, transparent 70%)', filter: 'blur(100px)' }} />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">

            {/* Preview do Cartão Fidelidade 3D (Fidelix) */}
            <div className="relative flex flex-col items-center justify-center p-4 gsap-reveal">

              <div className="w-full max-w-sm flex flex-col gap-4 relative z-10">

                {/* Header do Provedor */}
                <div className="glass-card p-4 flex items-center gap-3 cursor-default">
                  <div className="glass-card-glow" />
                  <div className="h-10 w-10 rounded-xl flex items-center justify-center text-lg font-bold"
                    style={{ background: 'rgba(139,92,246,0.1)', border: '1px solid rgba(139,92,246,0.2)' }}>
                    ⚡
                  </div>
                  <div className="min-w-0 flex-1">
                    <h4 className="font-bold text-sm text-zinc-100 truncate">Seu Negócio no Flow</h4>
                    <p className="text-[10px] text-zinc-500 truncate">Hub de Ferramentas / Fidelix</p>
                  </div>
                </div>

                {/* Cartão de Selos 3D (Fidelix) */}
                <div
                  ref={cardRef}
                  onMouseMove={handleMouseMove}
                  onMouseLeave={handleMouseLeave}
                  className="glass-panel p-5 select-none cursor-pointer floating-card"
                  style={{
                    transform: `perspective(1000px) rotateX(${rotate.x}deg) rotateY(${rotate.y}deg)`,
                    transformStyle: 'preserve-3d',
                  }}
                >
                  <div
                    className="pointer-events-none absolute -inset-px opacity-100 mix-blend-overlay rounded-2xl"
                    style={{
                      background: `radial-gradient(circle at ${glare.x}% ${glare.y}%, rgba(255,255,255,${glare.opacity}) 0%, transparent 60%)`,
                    }}
                  />

                  <MiniConfetes active={showConfete} />

                  <div className="flex justify-between items-start">
                    <div>
                      <span className="text-[9px] uppercase tracking-widest text-white/50">Fidelix</span>
                      <h5 className="font-extrabold text-xs text-white leading-tight mt-0.5">Cartão Fidelidade Digital</h5>
                    </div>
                    <span className="text-xl">⭐</span>
                  </div>

                  <div className="grid grid-cols-5 gap-1.5 my-3.5 justify-items-center">
                    {Array.from({ length: 10 }).map((_, i) => {
                      const ativo = i < selos;
                      return (
                        <div
                          key={i}
                          className={`flex aspect-square w-full items-center justify-center rounded-full text-xs font-bold transition-all duration-300 ${
                            ativo
                              ? 'bg-white text-zinc-950 shadow-md scale-100 rotate-6'
                              : 'bg-white/10 text-white/20 scale-95'
                          }`}
                        >
                          {ativo ? '⭐' : i + 1}
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex justify-between items-end border-t pt-2 text-[10px]" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
                    <div>
                      <span className="text-[8px] text-white/40 uppercase">Recompensa</span>
                      <p className="font-bold text-white truncate max-w-[120px]">Bônus Exclusivo</p>
                    </div>
                    <span className="font-extrabold text-xs text-white bg-white/10 px-2 py-0.5 rounded">
                      {selos}/10
                    </span>
                  </div>
                </div>

                {/* Botões de Ação */}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <GlassButton
                    onClick={handleAgendar}
                    size="default"
                    contentClassName="flex items-center justify-center w-full"
                  >
                    Agendar
                  </GlassButton>

                  <GlassButton
                    onClick={handleCarimbar}
                    disabled={carimbando}
                    size="default"
                    style={{ background: 'rgba(255,255,255,0.03)' }}
                    contentClassName="flex items-center justify-center gap-1.5 w-full font-bold"
                  >
                    <span>⭐</span>
                    <span>{carimbando ? '...' : 'Carimbar'}</span>
                  </GlassButton>
                </div>

              </div>
            </div>

            <div className="flex flex-col gap-6 gsap-reveal">
              <span className="text-[10px] font-bold tracking-widest uppercase px-3 py-1.5 rounded-full w-fit"
                style={{ color: 'var(--gold)', background: 'var(--gold-soft)', border: '1px solid rgba(77,158,255,0.2)' }}>
                05 / Hub de Ferramentas
              </span>
              <h2 className="text-3xl sm:text-5xl lg:text-6xl font-black text-white tracking-tight leading-[1.05] uppercase"
                style={{ textShadow: '0 0 60px rgba(77,158,255,0.1)' }}>
                Fidelix: Sua retenção integrada.
              </h2>
              <p className="text-zinc-400 text-base leading-relaxed max-w-lg">
                O agendamento do <strong style={{ color: 'var(--gold)' }}>Flow</strong> traz o cliente pela primeira vez, mas o <strong className="text-emerald-400">Fidelix</strong> garante que ele continue voltando. Cartela digital 3D acionada via QR Code ou no fechamento do agendamento.
              </p>

              <div className="flex flex-col gap-3 mt-2">
                {[
                  { title: 'Fidelidade Integrada', desc: 'Um único login para agendar e acumular pontos.' },
                  { title: 'Mais ferramentas em breve', desc: 'Relatórios avançados e automações de reengajamento.' },
                ].map((item, i) => (
                  <div key={i} className="flex gap-3 items-start text-sm">
                    <div className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5"
                      style={{ background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.15)' }}>
                      <Check className="h-3 w-3 text-emerald-400" />
                    </div>
                    <span className="text-zinc-300"><strong className="text-white">{item.title}</strong>: {item.desc}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 10. SEÇÃO 6: FLEXIBILIDADE (O ECOSSISTEMA MULTINICHO) */}
      <section id="ecossistema-secao" className="relative min-h-[100dvh] flex flex-col items-center justify-start border-t border-white/5 text-center" style={{ background: 'var(--bg)', zIndex: 10 }}>
        {/* Ambient glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[400px] rounded-full pointer-events-none"
          style={{ background: 'radial-gradient(circle, rgba(77,158,255,0.04) 0%, transparent 70%)', filter: 'blur(100px)' }} />

        <div className="relative max-w-7xl mx-auto px-6 py-16 w-full">
          <div className="flex flex-col items-center text-center gap-6 mb-16">
            <span className="text-[10px] font-bold tracking-widest uppercase px-3 py-1.5 rounded-full w-fit"
              style={{ color: 'var(--gold)', background: 'var(--gold-soft)', border: '1px solid rgba(77,158,255,0.2)' }}>
              06 / Flexibilidade
            </span>
            <h2 className="text-3xl sm:text-5xl lg:text-6xl font-black text-white tracking-tight leading-[1.05] uppercase"
              style={{ textShadow: '0 0 60px rgba(77,158,255,0.1)' }}>
              Múltiplos Segmentos.
            </h2>
            <p className="text-zinc-400 text-base max-w-xl">
              Escolha o segmento do seu negócio para experimentar a flexibilidade que o Flow entrega para cada indústria:
            </p>
          </div>

          {/* Grade de Nichos com seletores */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 max-w-4xl mx-auto justify-center">
            {Object.values(NICHOS).map(n => (
              <button
                key={n.id}
                onClick={() => handleSelectNicho(n.id)}
                className={`glass-card flex flex-col items-center justify-center p-5 cursor-pointer ${
                  nicho === n.id
                    ? '!border-[var(--gold-line)] !bg-[rgba(77,158,255,0.08)]'
                    : ''
                }`}
                style={nicho === n.id ? { boxShadow: '0 0 30px rgba(77,158,255,0.1), inset 0 1px 0 rgba(255,255,255,0.1)' } : {}}
              >
                <span className="text-3xl mb-3">{n.emoji}</span>
                <span className={`text-xs font-black uppercase tracking-wider ${nicho === n.id ? 'text-white' : 'text-zinc-400'}`}>{n.name}</span>
              </button>
            ))}
          </div>

        {/* Painel do Nicho Selecionado */}
        <div className="mt-16">
          <AnimatePresence mode="wait">
            {nicho === 'barbearia' ? (
              // SITE COMPLETO DA BARBEARIA (4 Seções lindas e imersivas com identidade de luxo preta e ouro/amber!)
              <motion.div
                key="site-barbearia-completo"
                initial={{ opacity: 0, y: 35 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -35 }}
                transition={{ duration: 0.6, ease: 'easeOut' }}
                className="glass-panel w-full text-left p-8 sm:p-14 mt-4 overflow-hidden relative font-sans !border-[rgba(77,158,255,0.15)]"
              >
                {/* Efeitos de Fundo Dourados */}
                <div className="absolute top-[-20%] left-[-20%] h-[50vw] w-[50vw] rounded-full bg-amber-500/10 blur-[120px] pointer-events-none" />
                <div className="absolute bottom-[-20%] right-[-20%] h-[40vw] w-[40vw] rounded-full bg-amber-600/5 blur-[120px] pointer-events-none" />

                {/* HEADER INTERNO DA BARBEARIA */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-6 mb-8 gap-4" style={{ borderBottom: '1px solid rgba(77,158,255,0.1)' }}>
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-xl flex items-center justify-center text-2.5xl"
                      style={{ background: 'var(--gold-soft)', border: '1px solid rgba(77,158,255,0.25)' }}>
                      💈
                    </div>
                    <div>
                      <h3 className="text-2xl font-black text-white tracking-tight uppercase">Dom Rafael</h3>
                      <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--gold)' }}>Barbearia de Elite</p>
                    </div>
                  </div>
                  <div className="flex gap-4 text-xs font-black uppercase tracking-widest" style={{ color: 'var(--gold)' }}>
                    <span>📍 Curitiba, PR</span>
                    <span>⭐ 5.0 (150+ avaliações)</span>
                  </div>
                </div>

                {/* SEÇÃO BARBER 1: HERO DA BARBEARIA */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center py-4">
                  <div className="flex flex-col gap-6">
                    <span className="text-[10px] font-black tracking-widest uppercase px-3.5 py-1.5 rounded-full w-fit"
                      style={{ color: 'var(--gold)', background: 'var(--gold-soft)', border: '1px solid rgba(77,158,255,0.2)' }}>
                      Seja Bem-vindo ao Club
                    </span>
                    <h2 className="text-4xl sm:text-6xl font-black text-white leading-none uppercase tracking-tight font-sans">
                      Corte clássico. <br />
                      Fidelidade <span className="text-amber-500 italic font-serif">VIP</span>.
                    </h2>
                    <p className="text-zinc-300 text-sm sm:text-base leading-relaxed">
                      Na <strong className="text-white">Dom Rafael</strong>, unimos a cutelaria clássica tradicional com a tecnologia de agendamento do <strong style={{ color: 'var(--gold)' }}>Flow</strong>. Escolha seu serviço abaixo e reserve sua cadeira em menos de 15 segundos!
                    </p>
                                        <div className="flex flex-col sm:flex-row gap-3 pt-2">
                      <GlassButton
                        onClick={handleBarberAgendar}
                        size="lg"
                        className="btn-magnetic"
                        style={{ '--btn-glow': 'linear-gradient(135deg, rgba(245, 158, 11, 0.4) 0%, rgba(217, 119, 6, 0.3) 100%)' } as any}
                        contentClassName="flex items-center justify-center font-black uppercase tracking-wider text-xs"
                      >
                        Agendar Horário
                      </GlassButton>
                      <a href="#barber-servicos" className="btn-magnetic inline-block">
                        <GlassButton
                          size="lg"
                          style={{ 
                            background: 'rgba(255,255,255,0.03)',
                            '--btn-glow': 'linear-gradient(135deg, rgba(245, 158, 11, 0.15) 0%, transparent 100%)'
                          } as any}
                          contentClassName="flex items-center justify-center font-black uppercase tracking-wider text-xs"
                        >
                          Ver Serviços
                        </GlassButton>
                      </a>
                    </div>
                  </div>

                  {/* Visual Ilustrativo da Cadeira de Luxo */}
                  <div className="glass-panel p-6 sm:p-8 flex flex-col gap-4 items-center text-center">
                    <div className="glass-card-glow" />
                    <div className="w-16 h-16 rounded-full flex items-center justify-center text-3xl"
                      style={{ background: 'var(--gold-soft)', border: '1px solid rgba(77,158,255,0.2)' }}>
                      ✂️
                    </div>
                    <h4 className="font-extrabold text-sm uppercase text-white tracking-wider">Navalha de Ouro Dom Rafael</h4>
                    <p className="text-xs text-zinc-400 leading-relaxed max-w-xs">
                      Atendimento exclusivo com toalha quente, massagem facial e seleção especial de cafés e whiskeys.
                    </p>
                    <div className="flex gap-2 items-center text-[10px] font-extrabold uppercase tracking-widest mt-2" style={{ color: 'var(--gold)' }}>
                      <Clock size={12} /> Terça a Sábado - 09:00 às 20:00
                    </div>
                  </div>
                </div>

                {/* SEÇÃO BARBER 2: TABELA DE SERVIÇOS */}
                <div id="barber-servicos" className="mt-24 border-t border-amber-500/10 pt-16">
                  <h3 className="text-3xl font-black text-white uppercase tracking-tight text-center mb-12 animate-pulse">
                    Nossos Serviços <span className="text-amber-500">&amp;</span> Combos
                  </h3>
                  
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Serviço 1 */}
                    <div className={`glass-card p-6 flex flex-col gap-4 ${barberSelectedService === 'degrade' ? 'border-amber-500/50 shadow-lg shadow-amber-500/5' : 'border-white/5 hover:border-white/10'}`}>
                      <div className="flex justify-between items-start">
                        <span className="text-lg">✂️</span>
                        <span className="text-[9px] font-black tracking-wider uppercase px-2.5 py-0.5 rounded" style={{ color: 'var(--gold)', background: 'var(--gold-soft)', border: '1px solid rgba(77,158,255,0.2)' }}>Campeão de Vendas</span>
                      </div>
                      <div>
                        <h4 className="font-extrabold text-base text-white uppercase">Corte Degradê Navalhado</h4>
                        <p className="text-[11px] text-zinc-400 leading-relaxed mt-1.5">Degradê moderno finalizado na navalha, com pomada modeladora inclusa.</p>
                      </div>
                      <div className="flex justify-between items-end border-t border-white/5 pt-4 mt-auto">
                        <div>
                          <span className="text-[9px] text-zinc-500 uppercase font-semibold">Valor</span>
                          <p className="text-lg font-black text-white">R$ 50</p>
                        </div>
                          <GlassButton
                          onClick={() => {
                            setBarberSelectedService('degrade');
                            }}
                          size="default"
                          className="w-full mt-4 btn-magnetic"
                          style={(barberSelectedService === 'degrade' 
                            ? { '--btn-glow': 'linear-gradient(135deg, rgba(245, 158, 11, 0.4) 0%, rgba(217, 119, 6, 0.3) 100%)' } 
                            : { background: 'rgba(255, 255, 255, 0.03)' }
                          ) as any}
                          contentClassName="flex items-center justify-center font-extrabold uppercase text-xs tracking-wider w-full"
                        >
                          {barberSelectedService === 'degrade' ? '✓ Selecionado' : 'Escolher Serviço'}
                        </GlassButton>
                      </div>
                    </div>

                    {/* Serviço 2 */}
                    <div className={`glass-card p-6 flex flex-col gap-4 ${barberSelectedService === 'barba' ? 'border-amber-500/50 shadow-lg shadow-amber-500/5' : 'border-white/5 hover:border-white/10'}`}>
                      <div className="flex justify-between items-start">
                        <span className="text-lg">🔥</span>
                        <span className="text-[9px] text-zinc-400 font-black tracking-wider uppercase bg-white/5 px-2.5 py-0.5 rounded">Terapia</span>
                      </div>
                      <div>
                        <h4 className="font-extrabold text-base text-white uppercase">Barba Terapia Completa</h4>
                        <p className="text-[11px] text-zinc-400 leading-relaxed mt-1.5">Desenho de barba alinhado com navalhete, toalha quente e óleos hidratantes.</p>
                      </div>
                      <div className="flex justify-between items-end border-t border-white/5 pt-4 mt-auto">
                        <div>
                          <span className="text-[9px] text-zinc-500 uppercase font-semibold">Valor</span>
                          <p className="text-lg font-black text-white">R$ 40</p>
                        </div>
                          <GlassButton
                          onClick={() => {
                            setBarberSelectedService('barba');
                            }}
                          size="default"
                          className="w-full mt-4 btn-magnetic"
                          style={(barberSelectedService === 'barba' 
                            ? { '--btn-glow': 'linear-gradient(135deg, rgba(245, 158, 11, 0.4) 0%, rgba(217, 119, 6, 0.3) 100%)' } 
                            : { background: 'rgba(255, 255, 255, 0.03)' }
                          ) as any}
                          contentClassName="flex items-center justify-center font-extrabold uppercase text-xs tracking-wider w-full"
                        >
                          {barberSelectedService === 'barba' ? '✓ Selecionado' : 'Escolher Serviço'}
                        </GlassButton>
                      </div>
                    </div>

                    {/* Combo VIP */}
                    <div className={`glass-card p-6 flex flex-col gap-4 ${barberSelectedService === 'combo' ? 'border-amber-500/50 shadow-lg shadow-amber-500/5' : 'border-white/5 hover:border-white/10'}`}>
                      <div className="flex justify-between items-start">
                        <span className="text-lg">👑</span>
                        <span className="text-[9px] font-black tracking-wider uppercase px-2.5 py-0.5 rounded" style={{ color: 'var(--gold)', background: 'var(--gold-soft)', border: '1px solid rgba(77,158,255,0.2)' }}>Combo VIP</span>
                      </div>
                      <div>
                        <h4 className="font-extrabold text-base text-white uppercase">Combo Dom Rafael</h4>
                        <p className="text-[11px] text-zinc-400 leading-relaxed mt-1.5">Corte degradê + Barboterapia completa com desconto especial e café gourmet.</p>
                      </div>
                      <div className="flex justify-between items-end border-t border-white/5 pt-4 mt-auto">
                        <div>
                          <span className="text-[9px] text-zinc-500 uppercase font-semibold">Valor Combo</span>
                          <p className="text-lg font-black text-amber-500">R$ 80</p>
                        </div>
                          <GlassButton
                          onClick={() => {
                            setBarberSelectedService('combo');
                            }}
                          size="default"
                          className="w-full mt-4 btn-magnetic"
                          style={(barberSelectedService === 'combo' 
                            ? { '--btn-glow': 'linear-gradient(135deg, rgba(245, 158, 11, 0.4) 0%, rgba(217, 119, 6, 0.3) 100%)' } 
                            : { background: 'rgba(255, 255, 255, 0.03)' }
                          ) as any}
                          contentClassName="flex items-center justify-center font-extrabold uppercase text-xs tracking-wider w-full"
                        >
                          {barberSelectedService === 'combo' ? '✓ Selecionado' : 'Escolher Serviço'}
                        </GlassButton>
                      </div>
                    </div>
                  </div>
                </div>

                {/* SEÇÃO BARBER 3: FIDELIX LUXO DO BARBEIRO (CLUBE VIP) */}
                <div className="mt-24 border-t border-amber-500/10 pt-16 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
                  
                  {/* Cartão de Selos Customizado Dourado e Preto (Fidelix Dom Rafael) */}
                  <div className="relative flex flex-col items-center justify-center">
                    <div className="w-full max-w-sm flex flex-col gap-4 relative">
                      
                      {/* Cartão de Selos 3D */}
                      <div 
                        ref={barberCardRef}
                        onMouseMove={handleBarberMouseMove}
                        onMouseLeave={handleBarberMouseLeave}
                        className="relative overflow-hidden rounded-2xl p-5 border border-amber-500/30 shadow-[0_12px_32px_rgba(0,0,0,0.6)] select-none bg-gradient-to-br from-zinc-950 via-zinc-900 to-zinc-950 transition-transform duration-200"
                        style={{
                          transform: `perspective(1000px) rotateX(${barberRotate.x}deg) rotateY(${barberRotate.y}deg)`,
                          transformStyle: 'preserve-3d',
                        }}
                      >
                        <div 
                          className="pointer-events-none absolute -inset-px opacity-100 mix-blend-overlay rounded-2xl"
                          style={{
                            background: `radial-gradient(circle at ${barberGlare.x}% ${barberGlare.y}%, rgba(255,255,255,${barberGlare.opacity}) 0%, transparent 60%)`,
                          }}
                        />

                        <MiniConfetes active={barberShowConfete} />

                        <div className="flex justify-between items-start">
                          <div>
                            <span className="text-[9px] uppercase tracking-widest text-amber-500/60 font-black">Club VIP</span>
                            <h5 className="font-extrabold text-sm text-white uppercase tracking-tight leading-none mt-1">Dom Rafael Premium</h5>
                          </div>
                          <span className="text-xl">💈</span>
                        </div>

                        {/* Grid de Selos com ícones de Tesoura/Navalha */}
                        <div className="grid grid-cols-5 gap-1.5 my-5 justify-items-center">
                          {Array.from({ length: 10 }).map((_, i) => {
                            const ativo = i < barberSelos;
                            return (
                              <div 
                                key={i} 
                                className={`flex aspect-square w-full items-center justify-center rounded-full text-xs font-bold transition-all duration-300 ${
                                  ativo 
                                    ? 'bg-amber-500 text-zinc-950 shadow-md scale-100 rotate-6 font-black' 
                                    : 'bg-white/5 text-white/20 border border-white/5 scale-95'
                                }`}
                              >
                                {ativo ? '✂️' : i + 1}
                              </div>
                            );
                          })}
                        </div>

                        <div className="flex justify-between items-end border-t border-amber-500/10 pt-2 text-[10px]">
                          <div>
                            <span className="text-[8px] text-zinc-500 uppercase">Benefício</span>
                            <p className="font-bold text-amber-500">10º Corte Grátis</p>
                          </div>
                          <span className="font-extrabold text-xs text-white bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 rounded">
                            {barberSelos}/10 Selos
                          </span>
                        </div>
                      </div>

                      {/* Botão de Demonstrativo de Carimbo */}
                      <GlassButton
                        onClick={handleBarberCarimbar}
                        disabled={barberCarimbando}
                        size="default"
                        className="w-full"
                        contentClassName="flex items-center justify-center gap-1.5 w-full font-black uppercase text-xs tracking-wider"
                      >
                        <span>✂️</span>
                        <span>{barberCarimbando ? 'Carimbando...' : 'Carimbar Fidelidade VIP'}</span>
                      </GlassButton>

                    </div>
                  </div>

                  <div className="flex flex-col gap-5">
                    <span className="text-[10px] font-black tracking-widest uppercase px-3.5 py-1.5 rounded-full w-fit"
                      style={{ color: 'var(--gold)', background: 'var(--gold-soft)', border: '1px solid rgba(77,158,255,0.2)' }}>
                      Fidelidade Dom Rafael
                    </span>
                    <h3 className="text-3xl font-black text-white uppercase tracking-tight leading-tight">
                      Corte dez vezes. <br />
                      O próximo é por nossa conta.
                    </h3>
                    <p className="text-zinc-400 text-sm leading-relaxed">
                      Através da integração nativa com o <strong className="text-emerald-400">Fidelix</strong> do Flow, seu cartão fidelidade de papel sumiu de vez. Acumule selos virtuais em tempo real no final de cada atendimento. Quando encher a cartela, seu prêmio VIP é liberado na hora!
                    </p>
                    <div className="space-y-3 border-t border-amber-500/10 pt-4">
                      <div className="flex gap-2.5 items-start text-xs sm:text-sm">
                        <Check className="h-4.5 w-4.5 shrink-0 mt-0.5" style={{ color: 'var(--gold)' }} />
                        <span className="text-zinc-300 font-medium">Sem cartões perdidos ou molhados no bolso.</span>
                      </div>
                      <div className="flex gap-2.5 items-start text-xs sm:text-sm">
                        <Check className="h-4.5 w-4.5 shrink-0 mt-0.5" style={{ color: 'var(--gold)' }} />
                        <span className="text-zinc-300 font-medium">Notificações por WhatsApp avisando quando seu brinde estiver pronto.</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* SEÇÃO BARBER 4: DEPOIMENTOS E MAPA DO ESPAÇO */}
                <div className="mt-24 border-t border-amber-500/10 pt-16">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
                    
                    {/* Avaliações */}
                    <div className="flex flex-col gap-6 text-left">
                      <h4 className="text-xl font-black text-white uppercase tracking-tight">O que dizem os Clientes</h4>
                      
                      <div className="flex flex-col gap-4">
                        <div className="glass-card p-4.5">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-white">Carlos Eduardo</span>
                            <span className="text-xs flex gap-0.5 font-bold" style={{ color: 'var(--gold)' }}>★★★★★</span>
                          </div>
                          <p className="text-xs text-zinc-400 leading-relaxed mt-2.5">
                            "Melhor degradê de Curitiba. O agendamento pelo Flow é inacreditavelmente fácil. Faço tudo em segundos enquanto tomo café."
                          </p>
                        </div>

                        <div className="glass-card p-4.5">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-white">Felipe Augusto</span>
                            <span className="text-xs flex gap-0.5 font-bold" style={{ color: 'var(--gold)' }}>★★★★★</span>
                          </div>
                          <p className="text-xs text-zinc-400 leading-relaxed mt-2.5">
                            "A barbearia Dom Rafael é diferenciada. A Barba Terapia é de outro planeta e o sistema de selos virtuais Fidelix é sensacional!"
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Localização e Rota */}
                    <div className="glass-panel p-6 flex flex-col gap-4">
                      <div className="flex items-center gap-2">
                        <MapPin className="w-5 h-5" style={{ color: 'var(--gold)' }} />
                        <h4 className="font-extrabold text-sm uppercase text-white tracking-wider">Endereço &amp; Contato</h4>
                      </div>
                      <p className="text-xs text-zinc-400 leading-relaxed">
                        Avenida Batel, 1500 - Batel <br />
                        Curitiba - PR, 80420-000
                      </p>
                      
                      {/* Mapa Simulado / Visual da Rota */}
                      <div className="h-28 rounded-xl bg-zinc-900 border border-white/5 flex items-center justify-center relative overflow-hidden shadow-inner select-none">
                        <div className="absolute inset-0 opacity-15 bg-[radial-gradient(circle_at_center,_#ffffff_1px,_transparent_1px)] bg-[size:10px_10px]" />
                        <div className="w-3 h-3 rounded-full bg-amber-500 absolute animate-ping z-10" />
                        <div className="w-2.5 h-2.5 rounded-full bg-amber-500 absolute border border-white z-10" />
                        <span className="text-[10px] text-zinc-500 uppercase tracking-widest font-extrabold mt-12 z-10">Batel, Curitiba - PR</span>
                      </div>

                      {/* Botão de Rota com contraste excelente */}
                      <GlassButton
                        size="default"
                        contentClassName="flex items-center justify-center w-full font-black uppercase text-xs tracking-wider"
                      >
                        Abrir no Google Maps
                      </GlassButton>
                    </div>
                  </div>
                </div>

                {/* BOTÃO PARA RETORNAR AO HUB DO FLOW */}
                <div className="mt-16 pt-8 flex justify-center" style={{ borderTop: '1px solid rgba(77,158,255,0.1)' }}>
                  <GlassButton
                    onClick={() => handleSelectNicho('newflow')}
                    size="default"
                    contentClassName="flex items-center justify-center gap-2 font-extrabold uppercase text-xs tracking-wider"
                  >
                    Voltar ao Flow Hub <Zap className="w-3.5 h-3.5" />
                  </GlassButton>
                </div>

              </motion.div>
            ) : (
              // EXIBIÇÃO PADRÃO DAS OUTRAS OPÇÕES DO HUB
              <motion.div
                key={nicho}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.4 }}
                className="glass-panel mt-4 p-6 sm:p-10 text-left max-w-3xl mx-auto relative"
              >
                <div className="flex items-center gap-3">
                  <span className="text-2xl">{c.emoji}</span>
                  <h3 className="text-xl sm:text-2xl font-extrabold text-white">{c.name}</h3>
                </div>
                
                <p className="mt-4 text-base font-bold transition-all duration-500" style={{ color: c.textColor }}>
                  {c.tagline}
                </p>
                
                <p className="mt-2 text-zinc-400 text-sm sm:text-base leading-relaxed transition-all duration-500">
                  {c.description}
                </p>

                <div className="mt-8 pt-6 border-t border-white/5 flex flex-col sm:flex-row gap-4 items-center justify-between">
                  <div>
                    <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-semibold">Valor do Hub Integrado</p>
                    <p className="text-xl font-black text-white mt-0.5">R$ 49 <span className="text-xs font-normal text-zinc-500">/mês tudo incluso</span></p>
                  </div>

                  <a href={nicho === 'newflow' ? '/register/barber' : `/register/${nicho}`}>
                    <GlassButton
                      size="default"
                      contentClassName="flex items-center justify-center gap-2 font-extrabold uppercase text-xs tracking-wider"
                    >
                      Ativar Painel {c.name}
                      <ArrowRight className="h-4 w-4" />
                    </GlassButton>
                  </a>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/5 bg-zinc-950 py-12 text-center relative z-10 mt-12">
        <div className="mx-auto max-w-7xl px-6 flex flex-col md:flex-row justify-between items-center gap-6">
          <img src="/logo-preta-png.png" alt="Flow" className="h-6 select-none" style={{ filter: 'brightness(0.8)' }} />
          <p className="text-xs text-zinc-500">© {new Date().getFullYear()} Flow. Todos os direitos reservados.</p>
        </div>
      </footer>
    </div>
  );
}
