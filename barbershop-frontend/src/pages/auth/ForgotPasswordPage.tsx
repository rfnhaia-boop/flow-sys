import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { authApi } from '../../api/services';
import { Button } from '../../components/ui/Button';

interface FormData { email: string; }

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>();

  const onSubmit = async (data: FormData) => {
    try {
      await authApi.forgotPassword(data.email);
    } catch {
      // O backend sempre responde com sucesso genérico; erros de rede não devem revelar nada.
    } finally {
      setSent(true);
      toast.success('Se o email existir, enviaremos instruções.');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(77,158,255,0.08) 0%, transparent 70%)', filter: 'blur(80px)' }} />

      <div className="w-full max-w-md relative z-10">
        <div className="glass-panel !rounded-2xl p-8">
          <div className="text-center mb-6">
            <img src="/logo-preta-png.png" alt="Flow" className="mx-auto h-10 mb-3 select-none" style={{ filter: 'brightness(0.8)' }} />
            <p className="text-xs uppercase tracking-[0.2em]" style={{ color: 'var(--text-faint)' }}>Esqueci minha senha</p>
          </div>

          {sent ? (
            <div className="text-center space-y-4">
              <p className="text-sm" style={{ color: 'var(--text)' }}>
                Se o email existir em nossa base, enviaremos instruções de redefinição de senha para ele.
              </p>
              <Link to="/login" className="inline-block font-medium hover:underline text-sm" style={{ color: 'var(--gold)' }}>
                Voltar para o login
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
              <p className="text-sm" style={{ color: 'var(--text-faint)' }}>
                Informe o email da sua conta e enviaremos um link para redefinir sua senha.
              </p>
              <div>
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

              <Button type="submit" loading={isSubmitting} className="w-full" size="lg">
                Enviar instruções
              </Button>
            </form>
          )}

          {!sent && (
            <div className="mt-6 text-center" style={{ borderTop: '1px solid var(--line)', paddingTop: '1.5rem' }}>
              <p className="text-sm" style={{ color: 'var(--text-faint)' }}>
                Lembrou a senha?{' '}
                <Link to="/login" className="font-medium hover:underline" style={{ color: 'var(--gold)' }}>Voltar ao login</Link>
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
