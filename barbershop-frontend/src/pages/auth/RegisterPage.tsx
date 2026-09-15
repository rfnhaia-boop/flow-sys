import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { authApi } from '../../api/services';
import { Button } from '../../components/ui/Button';
import { useGoogleIdTokenLogin } from '../../hooks/useGoogleIdTokenLogin';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';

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

interface ClientForm { name: string; email?: string; password: string; phone: string; }
interface BarberForm extends ClientForm { shopName: string; barberName: string; whatsApp: string; cep: string; number: string; }

export function RegisterPage() {
  const { type } = useParams<{ type?: string }>();
  const isBarber = type === 'barber';
  const { login, googleLogin, setAuthUser } = useAuth();
  const navigate = useNavigate();
  const [googleLoading, setGoogleLoading] = useState(false);
  const [cepLoading, setCepLoading] = useState(false);
  const [addressPreview, setAddressPreview] = useState('');

  const { register, handleSubmit, setValue, watch, formState: { errors, isSubmitting } } = useForm<BarberForm>();
  const cepValue = watch('cep');
  const numberValue = watch('number');

  const fetchCep = async (cep: string) => {
    const clean = cep.replace(/\D/g, '');
    if (clean.length !== 8) return;
    setCepLoading(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${clean}/json/`);
      const data = await res.json();
      if (data.erro) {
        toast.error('CEP não encontrado');
        setAddressPreview('');
        return;
      }
      setAddressPreview(`${data.logradouro}${data.bairro ? `, ${data.bairro}` : ''} — ${data.localidade}/${data.uf}`);
    } catch {
      toast.error('Erro ao buscar CEP');
    } finally {
      setCepLoading(false);
    }
  };

  const handleCepChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 8);
    const masked = digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
    setValue('cep', masked);
    if (digits.length === 8) fetchCep(masked);
    else setAddressPreview('');
  };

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
      if (response.user) setAuthUser(response.user);
      toast.success('Conta criada com sucesso! Bem-vindo!');
      navigate(isBarber ? '/dashboard' : '/busca');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Erro ao criar conta.');
    }
  };

  const handleGoogle = useGoogleIdTokenLogin({
    onCredential: async (idToken) => {
      setGoogleLoading(true);
      try {
        const loggedUser = await googleLogin(idToken);
        toast.success('Bem-vindo!');
        navigate(loggedUser.userType === 'Barber' ? '/dashboard' : '/busca');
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

  const inputStyle = { background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)', color: 'var(--text)', backdropFilter: 'blur(8px)' } as React.CSSProperties;

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden">
      {/* Ambient glow */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(77,158,255,0.08) 0%, transparent 70%)', filter: 'blur(80px)' }} />

      <div className="w-full max-w-md relative z-10">
        <div className="glass-panel !rounded-2xl p-8">
          <div className="text-center mb-6">
            <img src="/logo-preta-png.png" alt="Flow" className="mx-auto h-10 mb-3 select-none" style={{ filter: 'brightness(0.8)' }} />
            <h1 className="serif font-semibold text-2xl" style={{ color: 'var(--gold)', fontFamily: 'var(--font-display)' }}>
              {isBarber ? 'Cadastre seu Negócio' : 'Criar Conta'}
            </h1>
            <p className="mt-2 text-xs uppercase tracking-[0.2em]" style={{ color: 'var(--text-faint)' }}>
              {isBarber ? 'Comece a receber agendamentos hoje' : 'Encontre os melhores profissionais'}
            </p>
          </div>
          {!isBarber && (
            <>
              <button
                type="button"
                onClick={() => handleGoogle()}
                disabled={googleLoading}
                className="w-full flex items-center justify-center gap-3 px-5 py-3.5 rounded-xl text-sm font-medium transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
                style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)', color: '#fff', backdropFilter: 'blur(12px)' }}
              >
                <GoogleIcon size={18} />
                {googleLoading ? 'Conectando...' : 'Cadastrar com Google'}
              </button>

              <div className="flex items-center gap-3 my-5">
                <div className="flex-1 h-px" style={{ background: 'var(--line)' }} />
                <span className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-faint)' }}>ou</span>
                <div className="flex-1 h-px" style={{ background: 'var(--line)' }} />
              </div>
            </>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 gap-4">
              <div>
                <label className="block text-xs font-medium uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>Nome {isBarber ? 'completo' : ''}</label>
                <input {...register('name', { required: 'Nome é obrigatório' })}
                  placeholder="Seu nome" className="w-full px-4 py-3 rounded-xl outline-none transition-all" style={inputStyle} />
                {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name.message}</p>}
              </div>

              <div>
                <label className="block text-xs font-medium uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>Telefone / WhatsApp</label>
                <input {...register('phone', { required: 'Telefone é obrigatório' })}
                  placeholder="(11) 99999-9999" className="w-full px-4 py-3 rounded-xl outline-none transition-all" style={inputStyle} />
                {errors.phone && <p className="text-red-500 text-xs mt-1">{errors.phone.message}</p>}
              </div>

              <div>
                <label className="block text-xs font-medium uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>Email (opcional)</label>
                <input {...register('email', { pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Email inválido' } })}
                  type="email" placeholder="seu@email.com" className="w-full px-4 py-3 rounded-xl outline-none transition-all" style={inputStyle} />
                {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email.message}</p>}
              </div>

              {isBarber && (
                <>
                  <div>
                    <label className="block text-xs font-medium uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>Nome do Estabelecimento</label>
                    <input {...register('shopName', { required: 'Nome do estabelecimento é obrigatório' })}
                      placeholder="Meu Negócio" className="w-full px-4 py-3 rounded-xl outline-none transition-all" style={inputStyle} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>Seu Nome Profissional</label>
                    <input {...register('barberName', { required: 'Nome profissional é obrigatório' })}
                      placeholder="João Silva" className="w-full px-4 py-3 rounded-xl outline-none transition-all" style={inputStyle} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>WhatsApp para contato</label>
                    <input {...register('whatsApp', { required: 'WhatsApp é obrigatório' })}
                      placeholder="(11) 99999-9999" className="w-full px-4 py-3 rounded-xl outline-none transition-all" style={inputStyle} />
                  </div>

                  <div className="p-4 rounded-xl" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                    <p className="text-[10px] uppercase tracking-widest mb-3" style={{ color: 'var(--text-faint)' }}>Endereço do estabelecimento</p>
                    <div className="grid grid-cols-3 gap-3">
                      <div className="col-span-2">
                        <label className="block text-xs font-medium uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>CEP</label>
                        <div className="relative">
                          <input {...register('cep', { required: 'CEP é obrigatório' })}
                            value={cepValue || ''} onChange={e => handleCepChange(e.target.value)}
                            placeholder="00000-000" className="w-full px-4 py-3 rounded-xl outline-none transition-all" style={inputStyle} />
                          {cepLoading && (
                            <div className="absolute right-3 top-1/2 -translate-y-1/2">
                              <div className="w-4 h-4 border-2 border-t-transparent rounded-full animate-spin" style={{ borderColor: 'var(--gold)', borderTopColor: 'transparent' }} />
                            </div>
                          )}
                        </div>
                        {errors.cep && <p className="text-red-500 text-xs mt-1">{errors.cep.message}</p>}
                      </div>
                      <div>
                        <label className="block text-xs font-medium uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>Número</label>
                        <input {...register('number', { required: 'Obrigatório' })}
                          value={numberValue || ''} onChange={e => setValue('number', e.target.value)}
                          placeholder="123" className="w-full px-4 py-3 rounded-xl outline-none transition-all" style={inputStyle} />
                      </div>
                    </div>
                    {addressPreview && (
                      <p className="mt-3 text-xs" style={{ color: 'var(--text-muted)' }}>
                        📍 {addressPreview}{numberValue ? `, ${numberValue}` : ''}
                      </p>
                    )}
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-medium uppercase tracking-wider mb-1" style={{ color: 'var(--text-faint)' }}>Senha</label>
                <input {...register('password', { required: 'Senha é obrigatória', minLength: { value: 6, message: 'Mínimo 6 caracteres' } })}
                  type="password" placeholder="••••••••" className="w-full px-4 py-3 rounded-xl outline-none transition-all" style={inputStyle} />
                {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password.message}</p>}
              </div>
            </div>

            <Button type="submit" loading={isSubmitting} className="w-full mt-2" size="lg">
              {isBarber ? 'Cadastrar Negócio' : 'Criar Conta'}
            </Button>
          </form>

          <div className="mt-5 text-center space-y-2" style={{ borderTop: '1px solid rgba(255,255,255,0.04)', paddingTop: '1.25rem' }}>
            <p className="text-sm" style={{ color: 'var(--text-faint)' }}>
              Já tem conta? <Link to="/login" className="font-medium hover:underline" style={{ color: 'var(--gold)' }}>Entrar</Link>
            </p>
            {!isBarber && (
              <p className="text-sm" style={{ color: 'var(--text-faint)' }}>
                É profissional? <Link to="/register/barber" className="font-medium hover:underline" style={{ color: 'var(--gold)' }}>Cadastre seu negócio</Link>
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}