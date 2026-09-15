import { useRef, useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Eye, EyeOff } from 'lucide-react';
import { useGoogleIdTokenLogin } from '../../hooks/useGoogleIdTokenLogin';
import { useAuth } from '../../contexts/AuthContext';
import { homeForRole } from '../../utils/authNavigation';
import { Button } from '../../components/ui/Button';
import toast from 'react-hot-toast';
import gsap from 'gsap';

interface FormData { email: string; password: string; }

function GoogleIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
      <path fill="#FBBC05" d="M10.53 28.59a14.5 14.5 0 0 1 0-9.18l-7.98-6.19a24.01 24.01 0 0 0 0 21.56l7.98-6.19z"/>
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
    </svg>
  );
}

export function LoginPage() {
  const { login, googleLogin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPass, setShowPass] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>();
  const containerRef = useRef<HTMLDivElement>(null);
  const _googleBtnRef = useRef<HTMLButtonElement>(null);

  const destinationFor = (userType: 'Client' | 'Barber' | 'Admin' | 'Professional' | 'Receptionist') => {
    const requested = new URLSearchParams(location.search).get('returnTo');
    if (userType === 'Client' && requested?.startsWith('/') && !requested.startsWith('//')) return requested;
    return homeForRole(userType);
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });

    tl.fromTo(container.querySelectorAll('.ornament .line'),
      { scaleX: 0 }, { scaleX: 1, duration: 0.6 })
      .fromTo(container.querySelector('.ornament svg'),
        { rotation: -180, opacity: 0, scale: 0 },
        { rotation: 0, opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(2)' }, '-=0.3')
      .fromTo(container.querySelector('.login-title'),
        { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, ease: 'power4.out' }, '-=0.2')
      .fromTo(container.querySelector('.login-subtitle'),
        { y: 15, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4 }, '-=0.3')
      .fromTo(container.querySelector('.login-card'),
        { y: 60, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7, ease: 'power4.out' }, '-=0.2')
      .fromTo(container.querySelectorAll('.login-field'),
        { y: 25, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, stagger: 0.1, ease: 'power2.out' }, '-=0.1')
      .fromTo(container.querySelector('.login-submit'),
        { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: 'power2.out' }, '-=0.1')
      .fromTo(container.querySelector('.login-links'),
        { y: 15, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4 }, '-=0.1');

    return () => { tl.kill(); };
  }, []);

  const onSubmit = async (data: FormData) => {
    try {
      gsap.to('.login-submit', { scale: 0.97, duration: 0.1, yoyo: true, repeat: 1 });
      const loggedUser = await login(data.email, data.password);
      const dest = destinationFor(loggedUser.userType);
      gsap.to('.login-card', {
        y: -30, opacity: 0, duration: 0.4, ease: 'power3.in',
        onComplete: () => {
          toast.success('Bem-vindo de volta!');
          navigate(dest);
        }
      });
    } catch (err: any) {
      gsap.to('.login-card', {
        keyframes: [
          { x: -8, duration: 0.08 },
          { x: 8, duration: 0.08 },
          { x: -6, duration: 0.08 },
          { x: 6, duration: 0.08 },
          { x: -3, duration: 0.08 },
          { x: 0, duration: 0.08 },
        ],
      });
      toast.error(err.response?.data?.message || 'Credenciais inválidas.');
    }
  };

  const handleGoogle = useGoogleIdTokenLogin({
    onCredential: async (idToken) => {
      setGoogleLoading(true);
      try {
        const loggedUser = await googleLogin(idToken);
        const dest = destinationFor(loggedUser.userType);
        gsap.to('.login-card', {
          y: -30, opacity: 0, duration: 0.4, ease: 'power3.in',
          onComplete: () => {
            toast.success('Bem-vindo!');
            navigate(dest);
          }
        });
      } catch (err: any) {
        toast.error(err.response?.data?.message || 'Erro ao entrar com Google.');
      } finally {
        setGoogleLoading(false);
      }
    },
    onError: (message) => {
      setGoogleLoading(false);
      toast.error(message);
    },
  });

  return (
    <div ref={containerRef} className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden">
      {/* Ambient glow */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(77,158,255,0.08) 0%, transparent 70%)', filter: 'blur(80px)' }} />

      <div className="w-full max-w-md relative z-10">
        <div className="login-card glass-panel !rounded-2xl p-8">
          <div className="text-center mb-6">
            <img src="/logo-preta-png.png" alt="Flow" className="login-title mx-auto h-10 mb-3 select-none" style={{ filter: 'brightness(0.8)' }} />
            <p className="login-subtitle text-xs uppercase tracking-[0.2em]" style={{ color: 'var(--text-faint)' }}>Faça login na sua conta</p>
          </div>
          <button
            type="button"
            onClick={() => handleGoogle()}
            disabled={googleLoading}
            className="w-full flex items-center justify-center gap-3 px-5 py-3.5 rounded-xl text-sm font-medium transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
            style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)', color: '#fff', backdropFilter: 'blur(12px)' }}
          >
            <GoogleIcon size={18} />
            {googleLoading ? 'Conectando...' : 'Continuar com o Google'}
          </button>

          <div className="login-separator flex items-center gap-3 mb-5 mt-5">
            <div className="sep-line flex-1 h-px" style={{ background: 'var(--line)', transformOrigin: 'left' }} />
            <span className="sep-text text-xs uppercase tracking-wider" style={{ color: 'var(--text-faint)' }}>ou</span>
            <div className="sep-line flex-1 h-px" style={{ background: 'var(--line)', transformOrigin: 'right' }} />
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div className="login-field">
              <label className="block text-xs font-medium uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-faint)' }}>Email</label>
              <input
                {...register('email', { required: 'Email é obrigatório', pattern: { value: /\S+@\S+\.\S+/, message: 'Email inválido' } })}
                type="email"
                placeholder="seu@email.com"
                className="w-full px-4 py-3 rounded-xl outline-none transition-all"
                style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)', color: 'var(--text)', backdropFilter: 'blur(8px)' }}
              />
              {errors.email && <p className="text-red-400 text-xs mt-1">{errors.email.message}</p>}
            </div>

            <div className="login-field">
              <label className="block text-xs font-medium uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-faint)' }}>Senha</label>
              <div className="relative">
                <input
                  {...register('password', { required: 'Senha é obrigatória' })}
                  type={showPass ? 'text' : 'password'}
                  placeholder="••••••••"
                  className="w-full px-4 py-3 rounded-xl outline-none transition-all pr-12"
                  style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)', color: 'var(--text)', backdropFilter: 'blur(8px)' }}
                />
                <button type="button" onClick={() => setShowPass(s => !s)} className="absolute right-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-faint)' }}>
                  {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {errors.password && <p className="text-red-400 text-xs mt-1">{errors.password.message}</p>}
              <div className="text-right mt-1.5">
                <Link to="/esqueci-senha" className="text-xs font-medium hover:underline" style={{ color: 'var(--text-faint)' }}>
                  Esqueci minha senha
                </Link>
              </div>
            </div>

            <div className="login-submit">
              <Button type="submit" loading={isSubmitting} className="w-full" size="lg">
                Entrar
              </Button>
            </div>
          </form>

          <div className="login-links mt-6 text-center space-y-2" style={{ borderTop: '1px solid var(--line)', paddingTop: '1.5rem' }}>
            <p className="text-sm" style={{ color: 'var(--text-faint)' }}>
              Não tem conta?{' '}
              <Link to="/register" className="font-medium hover:underline" style={{ color: 'var(--gold)' }}>Cadastre-se</Link>
            </p>
            <p className="text-sm" style={{ color: 'var(--text-faint)' }}>
              É profissional?{' '}
              <Link to="/register/barber" className="font-medium hover:underline" style={{ color: 'var(--gold)' }}>Cadastre seu negócio</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}