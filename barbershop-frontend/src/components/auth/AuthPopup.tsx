import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { X, Eye, EyeOff } from 'lucide-react';
import { useGoogleIdTokenLogin } from '../../hooks/useGoogleIdTokenLogin';
import { useAuth } from '../../contexts/AuthContext';
import { authApi } from '../../api/services';
import { GlassButton } from '../ui/glass-button';
import toast from 'react-hot-toast';
import type { User } from '../../types';

// Placeholder visual — reaproveita glass-panel/glass-modal-backdrop do design system atual.
// Aguardando direção visual própria (Gemini) pra diferenciar do login do sistema interno.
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

interface LoginForm { email: string; password: string; }
interface RegisterForm { name: string; email: string; phone: string; password: string; }

interface AuthPopupProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: User) => void;
}

const inputStyle = { background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)', color: 'var(--text)', backdropFilter: 'blur(8px)' } as React.CSSProperties;

export function AuthPopup({ isOpen, onClose, onSuccess }: AuthPopupProps) {
  const { login, googleLogin, setAuthUser } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [showPass, setShowPass] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const loginForm = useForm<LoginForm>();
  const registerForm = useForm<RegisterForm>();

  const onLoginSubmit = async (data: LoginForm) => {
    try {
      const user = await login(data.email, data.password);
      onSuccess(user);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Credenciais inválidas.');
    }
  };

  const onRegisterSubmit = async (data: RegisterForm) => {
    try {
      const response = await authApi.registerClient(data);
      localStorage.setItem('accessToken', response.accessToken);
      localStorage.setItem('refreshToken', response.refreshToken);
      if (response.user) setAuthUser(response.user);
      toast.success('Conta criada com sucesso!');
      onSuccess(response.user);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Erro ao criar conta.');
    }
  };

  const handleGoogle = useGoogleIdTokenLogin({
    onCredential: async (idToken) => {
      setGoogleLoading(true);
      try {
        const user = await googleLogin(idToken);
        onSuccess(user);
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
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 glass-modal-backdrop z-[150] flex items-center justify-center p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: 30, opacity: 0, scale: 0.97 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 20, opacity: 0, scale: 0.97 }}
            transition={{ type: 'spring', damping: 26, stiffness: 260 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm glass-panel !rounded-2xl p-7 relative"
          >
            <button onClick={onClose} className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full bg-white/[0.04] text-zinc-400 hover:text-white border border-white/[0.06] transition-colors">
              <X size={14} />
            </button>

            <div className="text-center mb-5">
              <p className="text-xs uppercase tracking-[0.2em]" style={{ color: 'var(--text-faint)' }}>
                {mode === 'login' ? 'Entre para continuar' : 'Crie sua conta'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => handleGoogle()}
              disabled={googleLoading}
              className="w-full flex items-center justify-center gap-3 px-5 py-3 rounded-xl text-sm font-medium transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
              style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)', color: '#fff', backdropFilter: 'blur(12px)' }}
            >
              <GoogleIcon size={18} />
              {googleLoading ? 'Conectando...' : mode === 'login' ? 'Continuar com o Google' : 'Cadastrar com Google'}
            </button>

            <div className="flex items-center gap-3 my-4">
              <div className="flex-1 h-px" style={{ background: 'var(--line)' }} />
              <span className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-faint)' }}>ou</span>
              <div className="flex-1 h-px" style={{ background: 'var(--line)' }} />
            </div>

            {mode === 'login' ? (
              <form onSubmit={loginForm.handleSubmit(onLoginSubmit)} className="space-y-4">
                <div>
                  <input
                    {...loginForm.register('email', { required: true })}
                    type="email"
                    placeholder="seu@email.com"
                    className="w-full px-4 py-3 rounded-xl outline-none transition-all"
                    style={inputStyle}
                  />
                </div>
                <div className="relative">
                  <input
                    {...loginForm.register('password', { required: true })}
                    type={showPass ? 'text' : 'password'}
                    placeholder="••••••••"
                    className="w-full px-4 py-3 rounded-xl outline-none transition-all pr-12"
                    style={inputStyle}
                  />
                  <button type="button" onClick={() => setShowPass(s => !s)} className="absolute right-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-faint)' }}>
                    {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                <GlassButton type="submit" size="default" className="w-full" contentClassName="flex items-center justify-center font-black uppercase tracking-widest w-full text-xs">
                  {loginForm.formState.isSubmitting ? 'Entrando...' : 'Entrar'}
                </GlassButton>
              </form>
            ) : (
              <form onSubmit={registerForm.handleSubmit(onRegisterSubmit)} className="space-y-4">
                <input {...registerForm.register('name', { required: true })} placeholder="Seu nome" className="w-full px-4 py-3 rounded-xl outline-none transition-all" style={inputStyle} />
                <input {...registerForm.register('email', { required: true })} type="email" placeholder="seu@email.com" className="w-full px-4 py-3 rounded-xl outline-none transition-all" style={inputStyle} />
                <input {...registerForm.register('phone', { required: true })} placeholder="(11) 99999-9999" className="w-full px-4 py-3 rounded-xl outline-none transition-all" style={inputStyle} />
                <input {...registerForm.register('password', { required: true, minLength: 6 })} type="password" placeholder="••••••••" className="w-full px-4 py-3 rounded-xl outline-none transition-all" style={inputStyle} />
                <GlassButton type="submit" size="default" className="w-full" contentClassName="flex items-center justify-center font-black uppercase tracking-widest w-full text-xs">
                  {registerForm.formState.isSubmitting ? 'Criando...' : 'Criar Conta'}
                </GlassButton>
              </form>
            )}

            <div className="mt-5 text-center" style={{ borderTop: '1px solid var(--line)', paddingTop: '1rem' }}>
              <button
                type="button"
                onClick={() => setMode(m => m === 'login' ? 'register' : 'login')}
                className="text-sm hover:underline"
                style={{ color: 'var(--text-faint)' }}
              >
                {mode === 'login' ? (
                  <>Não tem conta? <span style={{ color: 'var(--gold)' }} className="font-medium">Cadastre-se</span></>
                ) : (
                  <>Já tem conta? <span style={{ color: 'var(--gold)' }} className="font-medium">Entrar</span></>
                )}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
