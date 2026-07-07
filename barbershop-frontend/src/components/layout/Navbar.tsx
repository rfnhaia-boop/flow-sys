import { Link, useNavigate } from 'react-router-dom';
import {
  Scissors, Moon, Sun, LayoutDashboard, Calendar,
  ImagePlus, Settings, Map, Trophy, BarChart2,
  ShoppingBag, Zap, ShieldCheck, Users
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useCart } from '../../contexts/CartContext';
import { NotificationsPanel } from '../ui/NotificationsPanel';
import { usePushNotifications } from '../../hooks/usePushNotifications';

export function Navbar() {
  const { user, logout, isBarber } = useAuth();
  const isAdmin = user?.userType === 'Admin';
  const { isDark, toggleTheme } = useTheme();
  const { permission, requestPermission } = usePushNotifications();
  const { count } = useCart();
  const navigate = useNavigate();

  const handleLogout = async () => { await logout(); navigate('/login'); };

  return (
    <nav
      translate="no"
      className="sticky top-0 z-50"
      style={{
        background: 'rgba(12,11,9,0.94)',
        borderBottom: '1px solid var(--gold-line)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">

          {/* Logo */}
          <Link to="/" className="flex items-center gap-2.5 flex-shrink-0">
            <Scissors className="w-5 h-5" style={{ color: 'var(--gold)' }} />
            <div className="hidden sm:block">
              <div className="serif font-semibold text-xl leading-none" style={{ color: 'var(--gold)', fontFamily: 'var(--font-display)' }}>
                Barbearia Rafa
              </div>
              <div className="text-[9px] tracking-[0.22em] uppercase leading-none mt-0.5" style={{ color: 'var(--text-faint)' }}>
                Est. 2026
              </div>
            </div>
          </Link>

          {/* Links centrais */}
          <div className="hidden md:flex items-center gap-1">
            <NavLink to="/ranking"       icon={<Trophy      size={14} />} label="Ranking"  />
            <NavLink to="/mapa"          icon={<Map         size={14} />} label="Mapa"     />
            <NavLink to="/loja"          icon={<ShoppingBag size={14} />} label="Loja"     />
            <NavLink to="/planos"        icon={<Zap         size={14} />} label="Planos"   />
            {isBarber && (
              <NavLink to="/meus-clientes" icon={<Users size={14} />} label="Clientes" />
            )}
          </div>

          {/* Ações direita */}
          <div className="flex items-center gap-0.5">
            {user ? (
              <>
                {isAdmin && (
                  <Link
                    to="/admin"
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all mr-1"
                    style={{ color: 'var(--gold)', border: '1px solid var(--gold-line)' }}
                  >
                    <ShieldCheck size={14} /> Admin
                  </Link>
                )}
                {isBarber ? (
                  <>
                    <NavIcon to="/dashboard"    icon={<LayoutDashboard size={19} />} label="Dashboard"     />
                    <NavIcon to="/agenda"        icon={<Calendar        size={19} />} label="Agenda"        />
                    <NavIcon to="/meu-conteudo"  icon={<ImagePlus       size={19} />} label="Meu Conteúdo"  />
                    <NavIcon to="/relatorios"    icon={<BarChart2       size={19} />} label="Relatórios"    />
                    <NavIcon to="/configuracoes" icon={<Settings        size={19} />} label="Configurações" />
                  </>
                ) : (
                  <NavIcon to="/appointments" icon={<Calendar size={19} />} label="Agendamentos" />
                )}


                {permission !== 'granted' && (
                  <button
                    onClick={requestPermission}
                    title="Ativar notificações push"
                    className="p-2 rounded-lg hidden sm:flex transition-colors"
                    style={{ color: 'var(--text-faint)' }}
                  >
                    🔔
                  </button>
                )}

                <NotificationsPanel />

                <Link to="/profile" className="p-1 rounded-lg ml-0.5" title="Perfil">
                  {user.profilePhotoUrl ? (
                    <img
                      src={user.profilePhotoUrl}
                      alt=""
                      className="w-7 h-7 rounded-full object-cover"
                      style={{ border: '1.5px solid var(--gold)' }}
                    />
                  ) : (
                    <div
                      className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold"
                      style={{ background: 'var(--gold-deep)', color: 'var(--gold-bright)', border: '1.5px solid var(--gold-line)' }}
                    >
                      {user.name[0].toUpperCase()}
                    </div>
                  )}
                </Link>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-sm font-medium px-3 py-1.5 transition-colors"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Entrar
                </Link>
                <Link
                  to="/register"
                  className="text-sm font-semibold px-4 py-2 rounded-full transition-all"
                  style={{ background: 'var(--gold)', color: 'var(--bg)' }}
                >
                  Cadastrar
                </Link>
              </>
            )}

            <button
              onClick={toggleTheme}
              className="p-2 rounded-lg transition-colors ml-0.5"
              title="Alternar tema"
            >
              {isDark
                ? <Sun className="w-5 h-5" style={{ color: 'var(--gold)' }} />
                : <Moon className="w-5 h-5" style={{ color: 'var(--text-faint)' }} />}
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
}

function NavLink({ to, icon, label }: { to: string; icon: React.ReactNode; label: string }) {
  return (
    <Link
      to={to}
      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium uppercase transition-all"
      style={{ color: 'var(--text-faint)', letterSpacing: '0.12em' }}
      onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = 'var(--gold)'; }}
      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = 'var(--text-faint)'; }}
    >
      {icon} {label}
    </Link>
  );
}

function NavIcon({ to, icon, label }: { to: string; icon: React.ReactNode; label: string }) {
  return (
    <Link
      to={to}
      className="p-2 rounded-lg transition-colors"
      style={{ color: 'var(--text-muted)' }}
      title={label}
      onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = 'var(--gold)'; }}
      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; }}
    >
      {icon}
    </Link>
  );
}
