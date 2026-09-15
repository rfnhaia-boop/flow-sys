import { useState, useRef, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { openAppointmentsPanel } from '../../utils/appointmentsPanelBus';
import { openSystemTutorial } from '../../utils/systemTutorialBus';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Scissors, LayoutDashboard, Calendar, Users, Globe, Grid,
  Settings, Map, Trophy, BarChart2,
  ShoppingBag, Zap, Tag, Plug, Menu, X, UserCog, Wallet, ChevronDown, ClipboardList, HelpCircle
} from 'lucide-react';

type MobileNavEntry =
  | { type: 'link'; to: string; icon: React.ReactNode; label: string }
  | { type: 'header'; label: string };
import { useAuth } from '../../contexts/AuthContext';
import { homeForRole } from '../../utils/authNavigation';
import { NotificationsPanel } from '../ui/NotificationsPanel';

const MARKETPLACE_ITEMS = [
  { to: '/busca',   icon: <Scissors    size={18} />, label: 'Buscar',  color: '#2FBF71' },
  { to: '/ranking', icon: <Trophy      size={18} />, label: 'Ranking', color: '#4D9EFF' },
  { to: '/mapa',    icon: <Map         size={18} />, label: 'Mapa',    color: '#378ADD' },
  { to: '/loja',    icon: <ShoppingBag size={18} />, label: 'Loja',    color: '#D85A30' },
  { to: '/planos',  icon: <Zap         size={18} />, label: 'Planos',  color: '#00D5FF' },
];

export function Navbar() {
  const { user, isBarber, isProfessional, isReceptionist, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [marketplaceOpenPath, setMarketplaceOpenPath] = useState<string | null>(null);
  const [mobileNavOpenPath, setMobileNavOpenPath] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const mobileNavRef = useRef<HTMLDivElement>(null);
  const marketplaceOpen = marketplaceOpenPath === location.pathname;
  const mobileNavOpen = mobileNavOpenPath === location.pathname;

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setMarketplaceOpenPath(null);
      }
      if (mobileNavRef.current && !mobileNavRef.current.contains(e.target as Node)) {
        setMobileNavOpenPath(null);
      }
    }
    if (marketplaceOpen || mobileNavOpen) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [marketplaceOpen, mobileNavOpen]);

  return (
    <nav
      translate="no"
      className="fixed inset-x-0 top-0 z-50"
      style={{
        background: 'rgba(12,11,9,0.94)',
        borderBottom: '1px solid rgba(255,255,255,0.06)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">

          <div className="flex items-center gap-1 flex-shrink-0">
            {/* Logo Minimizado */}
            <Link to={user ? homeForRole(user.userType) : '/'} className="flex items-center flex-shrink-0 opacity-80 hover:opacity-100 transition-opacity">
              <div className="w-8 h-8 rounded-full bg-white border border-[#2a2a2a] overflow-hidden">
                <img src="/logo-preta-png.png" alt="Flow" className="w-full h-full object-cover" />
              </div>
            </Link>

            {/* Menu mobile (hamburguer) */}
            <div className={`relative ${user && isBarber ? 'lg:hidden' : 'md:hidden'}`} ref={mobileNavRef}>
              <button
                onClick={() => setMobileNavOpenPath(mobileNavOpen ? null : location.pathname)}
                className="p-2 rounded-lg transition-colors text-[#a1a1aa] hover:text-white hover:bg-[#2a2a2a]/50"
              >
                {mobileNavOpen ? <X size={18} /> : <Menu size={18} />}
              </button>
              <AnimatePresence>
                {mobileNavOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    transition={{ duration: 0.2, ease: 'easeOut' }}
                    className="absolute top-full left-0 mt-3 p-2 rounded-2xl z-[100] flex flex-col gap-1"
                    style={{
                      background: 'rgba(20,20,20,0.96)',
                      backdropFilter: 'blur(32px) saturate(2)',
                      WebkitBackdropFilter: 'blur(32px) saturate(2)',
                      border: '1px solid rgba(255,255,255,0.08)',
                      boxShadow: '0 24px 48px -12px rgba(0,0,0,0.5), inset 0 1px 1px rgba(255,255,255,0.1)',
                      width: 'max-content',
                      minWidth: 180,
                    }}
                  >
                    {(user && isBarber ? [
                      { type: 'link', to: '/dashboard', icon: <LayoutDashboard size={15} />, label: 'Dashboard' },
                      { type: 'link', to: '/agenda', icon: <Calendar size={15} />, label: 'Agenda' },
                      { type: 'link', to: '/recepcao', icon: <ClipboardList size={15} />, label: 'Recepção' },
                      { type: 'header', label: 'Equipe' },
                      { type: 'link', to: '/meus-clientes', icon: <Users size={15} />, label: 'Clientes' },
                      { type: 'link', to: '/profissionais', icon: <UserCog size={15} />, label: 'Profissionais' },
                      { type: 'link', to: '/minha-pagina', icon: <Globe size={15} />, label: 'Minha Página' },
                      { type: 'header', label: 'Promoções' },
                      { type: 'link', to: '/ofertas', icon: <Tag size={15} />, label: 'Ofertas' },
                      { type: 'header', label: 'Financeiro' },
                      { type: 'link', to: '/financeiro', icon: <Wallet size={15} />, label: 'Financeiro' },
                      { type: 'link', to: '/relatorios', icon: <BarChart2 size={15} />, label: 'Relatórios' },
                    ] as MobileNavEntry[] : user && isProfessional ? [
                      { type: 'link', to: '/minha-area', icon: <Scissors size={15} />, label: 'Minha Área' },
                      { type: 'link', to: '/minha-agenda', icon: <Calendar size={15} />, label: 'Agenda' },
                      { type: 'link', to: '/meus-ganhos', icon: <Wallet size={15} />, label: 'Meus Ganhos' },
                    ] as MobileNavEntry[] : user && isReceptionist ? [
                      { type: 'link', to: '/recepcao', icon: <ClipboardList size={15} />, label: 'Recepção' },
                    ] as MobileNavEntry[] : [
                      { type: 'link', to: '/busca', icon: <Scissors size={15} />, label: 'Buscar' },
                      { type: 'link', to: '/ranking', icon: <Trophy size={15} />, label: 'Ranking' },
                      { type: 'link', to: '/mapa', icon: <Map size={15} />, label: 'Mapa' },
                      { type: 'link', to: '/loja', icon: <ShoppingBag size={15} />, label: 'Loja' },
                      { type: 'link', to: '/planos', icon: <Zap size={15} />, label: 'Planos' },
                    ] as MobileNavEntry[]).map((item, i) => {
                      if (item.type === 'header') {
                        return (
                          <p key={`h-${item.label}-${i}`} className="px-3 pt-2.5 pb-1 text-[9px] font-black uppercase tracking-widest" style={{ color: 'var(--text-faint)' }}>
                            {item.label}
                          </p>
                        );
                      }
                      const active = location.pathname === item.to;
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors"
                          style={{ color: active ? '#4D9EFF' : '#d4d4d8', background: active ? 'rgba(77,158,255,0.1)' : 'transparent' }}
                        >
                          {item.icon} {item.label}
                        </Link>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Links centrais - Pill */}
          {user && isBarber ? (
            <div className="hidden lg:flex items-center gap-1 bg-[#1c1c1c]/50 p-1.5 rounded-full border border-[#2a2a2a]">
              <NavLink to="/dashboard"     icon={<LayoutDashboard size={14} />} label="DASHBOARD" />
              <NavLink to="/agenda"        icon={<Calendar        size={14} />} label="AGENDA" />
              <NavLink to="/recepcao"      icon={<ClipboardList   size={14} />} label="RECEPÇÃO" />
              <NavGroupLink
                label="EQUIPE"
                icon={<Users size={14} />}
                options={[
                  { to: '/meus-clientes', icon: <Users size={14} />, label: 'Clientes' },
                  { to: '/profissionais', icon: <UserCog size={14} />, label: 'Profissionais' },
                ]}
              />
              <NavLink to="/minha-pagina"  icon={<Globe           size={14} />} label="MINHA PÁGINA" />
              <NavGroupLink
                label="PROMOÇÕES"
                icon={<Tag size={14} />}
                options={[
                  { to: '/ofertas', icon: <Tag size={14} />, label: 'Ofertas' },
                ]}
              />
              <NavGroupLink
                label="FINANCEIRO"
                icon={<Wallet size={14} />}
                options={[
                  { to: '/financeiro', icon: <Wallet size={14} />, label: 'Financeiro' },
                  { to: '/relatorios', icon: <BarChart2 size={14} />, label: 'Relatórios' },
                ]}
              />
            </div>
          ) : user && isProfessional ? (
            <div className="hidden md:flex items-center gap-1 bg-[#1c1c1c]/50 p-1.5 rounded-full border border-[#2a2a2a]">
              <NavLink to="/minha-area" icon={<Scissors size={14} />} label="MINHA ÁREA" />
              <NavLink to="/minha-agenda" icon={<Calendar size={14} />} label="AGENDA" />
              <NavLink to="/meus-ganhos" icon={<Wallet size={14} />} label="MEUS GANHOS" />
            </div>
          ) : user && isReceptionist ? (
            <div className="hidden md:flex items-center gap-1 bg-[#1c1c1c]/50 p-1.5 rounded-full border border-[#2a2a2a]">
              <NavLink to="/recepcao" icon={<ClipboardList size={14} />} label="RECEPÇÃO" />
            </div>
          ) : (
             <div className="hidden md:flex items-center gap-1">
                <NavLink to="/busca"         icon={<Scissors    size={14} />} label="Buscar"   />
                <NavLink to="/ranking"       icon={<Trophy      size={14} />} label="Ranking"  />
                <NavLink to="/mapa"          icon={<Map         size={14} />} label="Mapa"     />
                <NavLink to="/loja"          icon={<ShoppingBag size={14} />} label="Loja"     />
                <NavLink to="/planos"        icon={<Zap         size={14} />} label="Planos"   />
             </div>
          )}

          {/* Ações direita */}
          <div className="flex items-center gap-2">
            {user && isBarber ? (
              <>
                <div className="relative" ref={dropdownRef}>
                  <button
                    onClick={() => setMarketplaceOpenPath(marketplaceOpen ? null : location.pathname)}
                    className="p-2 rounded-lg transition-colors text-[#a1a1aa] hover:text-white hover:bg-[#2a2a2a]/50"
                    title="Mockups"
                  >
                    <Grid size={18} />
                  </button>

                  <AnimatePresence>
                    {marketplaceOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.95 }}
                        transition={{ duration: 0.2, ease: "easeOut" }}
                        className="absolute top-full right-0 mt-3 p-4 rounded-3xl z-[100]"
                        style={{
                          background: 'rgba(20,20,20,0.85)',
                          backdropFilter: 'blur(32px) saturate(2)',
                          WebkitBackdropFilter: 'blur(32px) saturate(2)',
                          border: '1px solid rgba(255,255,255,0.08)',
                          boxShadow: '0 24px 48px -12px rgba(0,0,0,0.5), inset 0 1px 1px rgba(255,255,255,0.1)',
                          width: 'max-content',
                        }}
                      >
                        <p className="text-[10px] font-bold uppercase tracking-widest mb-4 px-1 text-[#4D9EFF]" style={{ letterSpacing: '0.15em' }}>
                          Visão do cliente (Mockups)
                        </p>
                        <div className="flex gap-4">
                          {MARKETPLACE_ITEMS.map((item, i) => (
                            <motion.div
                              key={item.to}
                              initial={{ opacity: 0, scale: 0.8 }}
                              animate={{ opacity: 1, scale: 1 }}
                              transition={{ delay: i * 0.05, duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                            >
                              <Link
                                to={item.to}
                                className="flex flex-col items-center gap-1.5 group"
                              >
                                <div
                                  className="w-12 h-12 rounded-2xl flex items-center justify-center transition-all group-hover:scale-110 group-hover:-translate-y-1"
                                  style={{
                                    background: `rgba(255,255,255,0.04)`,
                                    border: `1px solid rgba(255,255,255,0.08)`,
                                    backdropFilter: 'blur(20px)',
                                    WebkitBackdropFilter: 'blur(20px)',
                                    color: item.color,
                                    boxShadow: 'inset 0 1px 1px rgba(255,255,255,0.1)',
                                  }}
                                >
                                  {item.icon}
                                </div>
                                <span className="text-[9px] font-medium transition-colors group-hover:text-[var(--text-muted)]" style={{ color: 'var(--text-faint)' }}>
                                  {item.label}
                                </span>
                              </Link>
                            </motion.div>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
                
                <button
                  onClick={() => { if (!openSystemTutorial()) navigate('/dashboard'); }}
                  title="Ajuda / Tutorial"
                  className="p-2 rounded-lg transition-colors text-[#a1a1aa] hover:text-white hover:bg-[#2a2a2a]/50"
                >
                  <HelpCircle size={18} />
                </button>

                <Link to="/conexoes" title="Conexões" className="p-2 rounded-lg transition-colors text-[#a1a1aa] hover:text-white hover:bg-[#2a2a2a]/50">
                  <Plug size={18} />
                </Link>

                <Link to="/configuracoes" className="p-2 rounded-lg transition-colors text-[#a1a1aa] hover:text-white hover:bg-[#2a2a2a]/50">
                  <Settings size={18} />
                </Link>

                <NotificationsPanel />

                <Link to="/profile" className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ml-2" style={{ background: '#b48d5b', color: '#000' }}>
                  {user?.name?.[0]?.toUpperCase() || 'U'}
                </Link>
              </>
            ) : user && isProfessional ? (
              <>
                <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold" style={{ background: '#4D9EFF', color: '#000' }}>
                  {user?.name?.[0]?.toUpperCase() || 'U'}
                </div>
                <button
                  onClick={() => logout()}
                  className="text-sm font-medium px-3 py-1.5 transition-colors text-[#a1a1aa] hover:text-white"
                >
                  Sair
                </button>
              </>
            ) : user && isReceptionist ? (
              <>
                <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold" style={{ background: '#2FBF71', color: '#000' }}>
                  {user?.name?.[0]?.toUpperCase() || 'U'}
                </div>
                <button
                  onClick={() => logout()}
                  className="text-sm font-medium px-3 py-1.5 transition-colors text-[#a1a1aa] hover:text-white"
                >
                  Sair
                </button>
              </>
            ) : user ? (
              <>
                <button
                  onClick={() => { if (!openAppointmentsPanel()) navigate('/appointments'); }}
                  title="Meus agendamentos"
                  className="p-2 rounded-lg transition-colors text-[#a1a1aa] hover:text-white hover:bg-[#2a2a2a]/50"
                >
                  <Calendar size={18} />
                </button>
                <NotificationsPanel />
                <Link
                  to="/profile"
                  title="Meu perfil"
                  className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ml-1"
                  style={{ background: '#4D9EFF', color: '#000' }}
                >
                  {user.name?.[0]?.toUpperCase() || 'U'}
                </Link>
              </>
            ) : (
               <>
                 <Link to="/login" className="text-sm font-medium px-3 py-1.5 transition-colors text-[#a1a1aa] hover:text-white">
                   Entrar
                 </Link>
                 <Link to="/register/barber" className="text-sm font-semibold px-4 py-2 rounded-full transition-all" style={{ border: '1px solid var(--gold)', color: 'var(--gold)' }}>
                   Cadastrar Negócio
                 </Link>
               </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}

function NavLink({ to, icon, label }: { to: string; icon: React.ReactNode; label: string }) {
  const location = useLocation();
  const isActive = location.pathname === to;
  return (
    <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
      <Link
        to={to}
        className="flex items-center gap-1.5 px-4 py-1.5 rounded-full text-[10px] font-semibold uppercase transition-all"
        style={{
          color: isActive ? '#fff' : '#a1a1aa',
          letterSpacing: '0.12em',
          background: isActive ? 'rgba(255,255,255,0.1)' : 'transparent',
        }}
      >
        {icon} {label}
      </Link>
    </motion.div>
  );
}

function NavGroupLink({ label, icon, options }: { label: string; icon: React.ReactNode; options: { to: string; icon: React.ReactNode; label: string }[] }) {
  const location = useLocation();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const isActive = options.some(o => location.pathname === o.to);
  const open = openPath === location.pathname;

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpenPath(null);
    }
    if (open) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setOpenPath(open ? null : location.pathname)}
        className="flex items-center gap-1.5 px-4 py-1.5 rounded-full text-[10px] font-semibold uppercase transition-all"
        style={{
          color: isActive || open ? '#fff' : '#a1a1aa',
          letterSpacing: '0.12em',
          background: isActive || open ? 'rgba(255,255,255,0.1)' : 'transparent',
        }}
      >
        {icon} {label}
        <ChevronDown size={11} style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }} />
      </motion.button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.96 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
            className="absolute top-full left-1/2 -translate-x-1/2 mt-2 p-1.5 rounded-2xl z-[100] flex flex-col gap-1"
            style={{
              background: 'rgba(20,20,20,0.96)',
              backdropFilter: 'blur(32px) saturate(2)',
              WebkitBackdropFilter: 'blur(32px) saturate(2)',
              border: '1px solid rgba(255,255,255,0.08)',
              boxShadow: '0 24px 48px -12px rgba(0,0,0,0.5), inset 0 1px 1px rgba(255,255,255,0.1)',
              width: 'max-content',
              minWidth: 160,
            }}
          >
            {options.map(opt => {
              const active = location.pathname === opt.to;
              return (
                <Link
                  key={opt.to}
                  to={opt.to}
                  className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap"
                  style={{ color: active ? '#4D9EFF' : '#d4d4d8', background: active ? 'rgba(77,158,255,0.1)' : 'transparent' }}
                >
                  {opt.icon} {opt.label}
                </Link>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
