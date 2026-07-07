import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Scissors, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '../../components/ui/Button';
import toast from 'react-hot-toast';

interface FormData { email: string; password: string; }

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [showPass, setShowPass] = useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>();

  const onSubmit = async (data: FormData) => {
    try {
      await login(data.email, data.password);
      toast.success('Bem-vindo de volta!');
      navigate('/');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Credenciais inválidas.');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="ornament justify-center mb-5" style={{ maxWidth: 160, margin: '0 auto 20px' }}>
            <div className="line" /><Scissors size={14} style={{ color: 'var(--gold)', flexShrink: 0 }} /><div className="line" />
          </div>
          <h1 className="serif font-semibold text-4xl hero-on-photo" style={{ color: 'var(--gold)', fontFamily: 'var(--font-display)', textShadow: '0 2px 16px rgba(0,0,0,0.9)' }}>Barbearia Rafa</h1>
          <p className="mt-2 text-xs uppercase tracking-[0.2em] hero-on-photo-muted" style={{ color: 'var(--text-faint)', textShadow: '0 1px 8px rgba(0,0,0,0.9)' }}>Faça login na sua conta</p>
        </div>

        <div className="rounded-2xl p-8" style={{ background: 'rgba(22,20,16,0.82)', border: '1px solid var(--line)', backdropFilter: 'blur(16px)' }}>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-faint)' }}>Email</label>
              <input
                {...register('email', { required: 'Email é obrigatório', pattern: { value: /\S+@\S+\.\S+/, message: 'Email inválido' } })}
                type="email"
                placeholder="seu@email.com"
                className="w-full px-4 py-3 rounded-xl outline-none transition-all"
                style={{ background: 'var(--bg3)', border: '1px solid var(--line)', color: 'var(--text)' }}
              />
              {errors.email && <p className="text-red-400 text-xs mt-1">{errors.email.message}</p>}
            </div>

            <div>
              <label className="block text-xs font-medium uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-faint)' }}>Senha</label>
              <div className="relative">
                <input
                  {...register('password', { required: 'Senha é obrigatória' })}
                  type={showPass ? 'text' : 'password'}
                  placeholder="••••••••"
                  className="w-full px-4 py-3 rounded-xl outline-none transition-all pr-12"
                  style={{ background: 'var(--bg3)', border: '1px solid var(--line)', color: 'var(--text)' }}
                />
                <button type="button" onClick={() => setShowPass(s => !s)} className="absolute right-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-faint)' }}>
                  {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {errors.password && <p className="text-red-400 text-xs mt-1">{errors.password.message}</p>}
            </div>

            <Button type="submit" loading={isSubmitting} className="w-full" size="lg">
              Entrar
            </Button>
          </form>

          <div className="mt-6 text-center space-y-2" style={{ borderTop: '1px solid var(--line)', paddingTop: '1.5rem' }}>
            <p className="text-sm" style={{ color: 'var(--text-faint)' }}>
              Não tem conta?{' '}
              <Link to="/register" className="font-medium hover:underline" style={{ color: 'var(--gold)' }}>Cadastre-se</Link>
            </p>
            <p className="text-sm" style={{ color: 'var(--text-faint)' }}>
              É barbeiro?{' '}
              <Link to="/register/barber" className="font-medium hover:underline" style={{ color: 'var(--gold)' }}>Cadastre sua barbearia</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
