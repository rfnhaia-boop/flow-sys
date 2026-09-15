import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Eye, EyeOff } from 'lucide-react';
import toast from 'react-hot-toast';
import { authApi } from '../../api/services';
import { Button } from '../../components/ui/Button';

interface FormData { password: string; confirmPassword: string; }

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const [showPass, setShowPass] = useState(false);
  const [done, setDone] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const { register, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm<FormData>();

  const onSubmit = async (data: FormData) => {
    setErrorMessage(null);
    if (!token) {
      setErrorMessage('Link inválido: token de redefinição não encontrado.');
      return;
    }
    try {
      await authApi.resetPassword(token, data.password);
      setDone(true);
      toast.success('Senha redefinida com sucesso!');
    } catch (err: any) {
      setErrorMessage(err.response?.data?.message || 'Token inválido ou expirado. Solicite um novo link.');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(77,158,255,0.08) 0%, transparent 70%)', filter: 'blur(80px)' }} />

      <div className="w-full max-w-md relative z-10">
        <div className="glass-panel !rounded-2xl p-8">
          <div className="text-center mb-6">
            <img src="/logo-preta-png.png" alt="Flow" className="mx-auto h-10 mb-3 select-none" style={{ filter: 'brightness(0.8)' }} />
            <p className="text-xs uppercase tracking-[0.2em]" style={{ color: 'var(--text-faint)' }}>Redefinir senha</p>
          </div>

          {done ? (
            <div className="text-center space-y-4">
              <p className="text-sm" style={{ color: 'var(--text)' }}>Sua senha foi redefinida com sucesso.</p>
              <Link to="/login">
                <Button className="w-full" size="lg">Ir para o login</Button>
              </Link>
            </div>
          ) : !token ? (
            <div className="text-center space-y-4">
              <p className="text-red-400 text-sm">Link inválido: token de redefinição não encontrado.</p>
              <Link to="/esqueci-senha" className="inline-block font-medium hover:underline text-sm" style={{ color: 'var(--gold)' }}>
                Solicitar novo link
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
              <div>
                <label className="block text-xs font-medium uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-faint)' }}>Nova senha</label>
                <div className="relative">
                  <input
                    {...register('password', { required: 'Senha é obrigatória', minLength: { value: 6, message: 'Mínimo 6 caracteres' } })}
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
              </div>

              <div>
                <label className="block text-xs font-medium uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-faint)' }}>Confirmar nova senha</label>
                <input
                  {...register('confirmPassword', {
                    required: 'Confirme a senha',
                    validate: (value) => value === watch('password') || 'As senhas não coincidem',
                  })}
                  type={showPass ? 'text' : 'password'}
                  placeholder="••••••••"
                  className="w-full px-4 py-3 rounded-xl outline-none transition-all"
                  style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)', color: 'var(--text)', backdropFilter: 'blur(8px)' }}
                />
                {errors.confirmPassword && <p className="text-red-400 text-xs mt-1">{errors.confirmPassword.message}</p>}
              </div>

              {errorMessage && <p className="text-red-400 text-sm text-center">{errorMessage}</p>}

              <Button type="submit" loading={isSubmitting} className="w-full" size="lg">
                Redefinir senha
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
