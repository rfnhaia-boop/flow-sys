import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Scissors } from 'lucide-react';
import { authApi } from '../../api/services';
import { Button } from '../../components/ui/Button';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';

interface ClientForm { name: string; email: string; password: string; phone: string; }
interface BarberForm extends ClientForm { shopName: string; barberName: string; whatsApp: string; }

export function RegisterPage() {
  const { type } = useParams<{ type?: string }>();
  const isBarber = type === 'barber';
  const { login } = useAuth();
  const navigate = useNavigate();

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<BarberForm>();

  const onSubmit = async (data: BarberForm) => {
    try {
      let response;
      if (isBarber) {
        response = await authApi.registerBarber(data);
      } else {
        response = await authApi.registerClient(data);
      }
      localStorage.setItem('accessToken', response.accessToken);
      localStorage.setItem('refreshToken', response.refreshToken);
      toast.success('Conta criada com sucesso! Bem-vindo!');
      navigate('/');
      window.location.reload();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Erro ao criar conta.');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="ornament justify-center mb-5" style={{ maxWidth: 160, margin: '0 auto 20px' }}>
            <div className="line" /><Scissors size={14} style={{ color: 'var(--gold)', flexShrink: 0 }} /><div className="line" />
          </div>
          <h1 className="serif font-semibold text-4xl" style={{ color: 'var(--gold)', fontFamily: 'var(--font-display)' }}>
            {isBarber ? 'Cadastre sua Barbearia' : 'Criar Conta'}
          </h1>
          <p className="mt-2 text-xs uppercase tracking-[0.2em]" style={{ color: 'var(--text-faint)' }}>
            {isBarber ? 'Comece a receber agendamentos hoje' : 'Encontre os melhores barbeiros'}
          </p>
        </div>

        <div className="rounded-2xl p-8" style={{ background: 'rgba(22,20,16,0.82)', border: '1px solid var(--line)', backdropFilter: 'blur(16px)' }}>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 gap-4">
              <div>
                <label className="block text-xs font-medium uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' } as React.CSSProperties}>Nome {isBarber ? 'completo' : ''}</label>
                <input {...register('name', { required: 'Nome é obrigatório' })}
                  placeholder="Seu nome" className="w-full px-4 py-3 rounded-xl outline-none transition-all" style={{ background: 'var(--bg3)', border: '1px solid var(--line)', color: 'var(--text)' } as React.CSSProperties} />
                {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name.message}</p>}
              </div>

              <div>
                <label className="block text-xs font-medium uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' } as React.CSSProperties}>Email</label>
                <input {...register('email', { required: 'Email é obrigatório' })}
                  type="email" placeholder="seu@email.com" className="w-full px-4 py-3 rounded-xl outline-none transition-all" style={{ background: 'var(--bg3)', border: '1px solid var(--line)', color: 'var(--text)' } as React.CSSProperties} />
                {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email.message}</p>}
              </div>

              <div>
                <label className="block text-xs font-medium uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' } as React.CSSProperties}>Telefone / WhatsApp</label>
                <input {...register('phone', { required: 'Telefone é obrigatório' })}
                  placeholder="(11) 99999-9999" className="w-full px-4 py-3 rounded-xl outline-none transition-all" style={{ background: 'var(--bg3)', border: '1px solid var(--line)', color: 'var(--text)' } as React.CSSProperties} />
              </div>

              {isBarber && (
                <>
                  <div>
                    <label className="block text-xs font-medium uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' } as React.CSSProperties}>Nome da Barbearia</label>
                    <input {...register('shopName', { required: 'Nome da barbearia é obrigatório' })}
                      placeholder="Barbearia do João" className="w-full px-4 py-3 rounded-xl outline-none transition-all" style={{ background: 'var(--bg3)', border: '1px solid var(--line)', color: 'var(--text)' } as React.CSSProperties} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' } as React.CSSProperties}>Nome do Barbeiro</label>
                    <input {...register('barberName', { required: 'Nome do barbeiro é obrigatório' })}
                      placeholder="João Silva" className="w-full px-4 py-3 rounded-xl outline-none transition-all" style={{ background: 'var(--bg3)', border: '1px solid var(--line)', color: 'var(--text)' } as React.CSSProperties} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' } as React.CSSProperties}>WhatsApp para contato</label>
                    <input {...register('whatsApp', { required: 'WhatsApp é obrigatório' })}
                      placeholder="(11) 99999-9999" className="w-full px-4 py-3 rounded-xl outline-none transition-all" style={{ background: 'var(--bg3)', border: '1px solid var(--line)', color: 'var(--text)' } as React.CSSProperties} />
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-medium uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' } as React.CSSProperties}>Senha</label>
                <input {...register('password', { required: 'Senha é obrigatória', minLength: { value: 6, message: 'Mínimo 6 caracteres' } })}
                  type="password" placeholder="••••••••" className="w-full px-4 py-3 rounded-xl outline-none transition-all" style={{ background: 'var(--bg3)', border: '1px solid var(--line)', color: 'var(--text)' } as React.CSSProperties} />
                {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password.message}</p>}
              </div>
            </div>

            <Button type="submit" loading={isSubmitting} className="w-full mt-2" size="lg">
              {isBarber ? 'Cadastrar Barbearia' : 'Criar Conta'}
            </Button>
          </form>

          <div className="mt-5 text-center space-y-2">
            <p className="text-sm" style={{ color: 'var(--text-faint)' } as React.CSSProperties}>
              Já tem conta? <Link to="/login" className="font-medium hover:underline" style={{ color: 'var(--gold)' } as React.CSSProperties}>Entrar</Link>
            </p>
            {!isBarber && (
              <p className="text-sm" style={{ color: 'var(--text-faint)' } as React.CSSProperties}>
                É barbeiro? <Link to="/register/barber" className="font-medium hover:underline" style={{ color: 'var(--gold)' } as React.CSSProperties}>Cadastre sua barbearia</Link>
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
