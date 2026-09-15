import { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { api } from '../../api/client';
import { usersApi, availabilityApi } from '../../api/services';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '../../components/ui/Button';
import { WeeklyAvailabilityEditor } from '../../components/availability/WeeklyAvailabilityEditor';
import { SchedulingExceptionsPanel } from '../../components/availability/SchedulingExceptionsPanel';
import { MapPin, Clock, Check, Save, CreditCard, QrCode, Banknote, Camera, ImagePlus, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import type { SetAvailabilityDay } from '../../types';

// ─── tipos ───────────────────────────────────────────────────────────────────
interface EnderecoForm {
  cep: string;
  number: string;
  address: string;
  neighborhood: string;
  city: string;
  state: string;
  whatsApp: string;
  description: string;
  specialties: string;
}

// ─── componente ──────────────────────────────────────────────────────────────
export function ConfiguracoesPage() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const photoInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<'endereco' | 'horarios' | 'pagamentos' | 'fotos'>('endereco');
  const [payment, setPayment] = useState({ acceptsPix: true, acceptsCard: true, acceptsCash: true, pixKey: '' });
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [cepLoading, setCepLoading] = useState(false);
  const [addressPreview, setAddressPreview] = useState('');

  // Carrega perfil do barbeiro logado
  const { data: profile, isLoading } = useQuery({
    queryKey: ['barber-profile-me'],
    queryFn: () => api.get('/barbers/me').then(r => r.data),
  });

  // Permissão separada porque não faz parte do DTO público (BarberProfileDto é
  // compartilhado com a busca pública de barbearias).
  const { data: allowProfessionalsData } = useQuery({
    queryKey: ['allow-professionals-to-open-operation'],
    queryFn: () => api.get<{ allow: boolean }>('/barbers/allow-professionals-to-open-operation').then(r => r.data),
  });

  const toggleAllowProfessionalsOpen = useMutation({
    mutationFn: (allow: boolean) => api.put('/barbers/allow-professionals-to-open-operation', { allow }),
    onSuccess: () => { toast.success('Preferência salva!'); qc.invalidateQueries({ queryKey: ['allow-professionals-to-open-operation'] }); },
    onError: () => toast.error('Erro ao salvar preferência.'),
  });

  // Carrega disponibilidade atual (Entrega 3 — formato de múltiplos períodos por dia)
  const { data: availData, isLoading: loadingAvail, isError: availError } = useQuery({
    queryKey: ['my-availability'],
    queryFn: availabilityApi.getGeneral,
    enabled: tab === 'horarios',
  });

  // Formulário de endereço
  const { register, handleSubmit, reset, setValue, watch, formState: { isSubmitting } } = useForm<EnderecoForm>();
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
      setValue('address', data.logradouro || '');
      setValue('neighborhood', data.bairro || '');
      setValue('city', data.localidade || '');
      setValue('state', data.uf || '');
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

  useEffect(() => {
    if (profile) {
      reset({
        cep:         '',
        number:      '',
        address:     profile.address     ?? '',
        neighborhood:profile.neighborhood ?? '',
        city:        profile.city         ?? '',
        state:       profile.state        ?? '',
        whatsApp:    profile.whatsApp     ?? '',
        description: profile.description  ?? '',
        specialties: profile.specialties  ?? '',
      });
      setPayment({
        acceptsPix:  profile.acceptsPix  ?? true,
        acceptsCard: profile.acceptsCard ?? true,
        acceptsCash: profile.acceptsCash ?? true,
        pixKey:      profile.pixKey      ?? '',
      });
    }
  }, [profile, reset]);

  // Salvar endereço/perfil
  const saveEndereco = useMutation({
    mutationFn: (data: EnderecoForm) => api.put('/barbers/profile', {
      shopName:    profile?.shopName    ?? '',
      barberName:  profile?.barberName  ?? '',
      whatsApp:    data.whatsApp,
      description: data.description,
      specialties: data.specialties,
      address:     data.number ? `${data.address}${data.address ? `, ${data.number}` : data.number}` : data.address,
      city:        data.city,
      neighborhood:data.neighborhood,
      state:       data.state,
    }),
    onSuccess: () => { toast.success('Endereço salvo!'); qc.invalidateQueries({ queryKey: ['barber-profile-me'] }); },
    onError:   () => toast.error('Erro ao salvar endereço.'),
  });

  // Salvar disponibilidade
  const saveHorarios = useMutation({
    mutationFn: (days: SetAvailabilityDay[]) => availabilityApi.setGeneral(days),
    onSuccess: () => { toast.success('Horários salvos!'); qc.invalidateQueries({ queryKey: ['my-availability'] }); },
    onError:   (err: any) => toast.error(err?.response?.data?.message ?? err?.response?.data ?? 'Erro ao salvar horários.'),
  });

  // Salvar formas de pagamento
  const savePagamentos = useMutation({
    mutationFn: () => api.put('/barbers/profile', {
      shopName:    profile?.shopName    ?? '',
      barberName:  profile?.barberName  ?? '',
      whatsApp:    profile?.whatsApp    ?? '',
      description: profile?.description ?? '',
      specialties: profile?.specialties ?? '',
      address:     profile?.address     ?? '',
      city:        profile?.city        ?? '',
      neighborhood:profile?.neighborhood ?? '',
      state:       profile?.state       ?? '',
      acceptsPix:  payment.acceptsPix,
      acceptsCard: payment.acceptsCard,
      acceptsCash: payment.acceptsCash,
      pixKey:      payment.pixKey || null,
    }),
    onSuccess: () => { toast.success('Formas de pagamento salvas!'); qc.invalidateQueries({ queryKey: ['barber-profile-me'] }); },
    onError:   () => toast.error('Erro ao salvar pagamentos.'),
  });

  const handleProfilePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      await usersApi.uploadProfilePhoto(file);
      toast.success('Foto de perfil atualizada! Recarregue a página para ver.');
      qc.invalidateQueries({ queryKey: ['barber-profile-me'] });
    } catch { toast.error('Erro ao enviar foto.'); }
    finally { setUploadingPhoto(false); e.target.value = ''; }
  };

  const handleGalleryPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingGallery(true);
    try {
      await usersApi.uploadBarberPhoto(file);
      toast.success('Foto adicionada à galeria!');
      qc.invalidateQueries({ queryKey: ['barber-profile-me'] });
    } catch { toast.error('Erro ao enviar foto.'); }
    finally { setUploadingGallery(false); e.target.value = ''; }
  };

  const handleDeletePhoto = async (photoId: string) => {
    try {
      await usersApi.deleteBarberPhoto(photoId);
      toast.success('Foto removida.');
      qc.invalidateQueries({ queryKey: ['barber-profile-me'] });
    } catch { toast.error('Erro ao remover foto.'); }
  };

  if (isLoading) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="w-8 h-8 border-4 border-[var(--gold)] border-t-transparent rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="min-h-screen relative overflow-hidden py-8 px-4 sm:px-6 font-sans">
      {/* Dark overlay to ensure contrast over global background */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px] -z-10" />

      <div className="max-w-3xl mx-auto">
        <h1 className="text-2xl sm:text-3xl font-black text-white tracking-wider uppercase mb-6 font-sans">
          Configurações
        </h1>

        {/* Tabs */}
        <div className="bg-zinc-950/70 backdrop-blur-xl rounded-2xl border border-zinc-900 p-1.5 flex gap-1.5 mb-6 w-fit overflow-x-auto max-w-full shadow-2xl">
          <TabBtn active={tab === 'endereco'}   onClick={() => setTab('endereco')}   icon={<MapPin      size={15}/>} label="Endereço & Perfil" />
          <TabBtn active={tab === 'horarios'}   onClick={() => setTab('horarios')}   icon={<Clock       size={15}/>} label="Horários" />
          <TabBtn active={tab === 'pagamentos'} onClick={() => setTab('pagamentos')} icon={<CreditCard  size={15}/>} label="Pagamentos" />
          <TabBtn active={tab === 'fotos'}      onClick={() => setTab('fotos')}      icon={<Camera      size={15}/>} label="Fotos" />
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.25 }}
          >
            {/* ── ABA ENDEREÇO ── */}
            {tab === 'endereco' && (
              <form onSubmit={handleSubmit(d => saveEndereco.mutate(d))} className="space-y-4">
                <Section title="Contato">
                  <Field label="WhatsApp *" placeholder="(11) 99999-9999" {...register('whatsApp')} />
                </Section>

                <Section title="Localização">
                  <div className="grid grid-cols-3 gap-4">
                    <div className="col-span-2 font-sans">
                      <label className="block text-[10px] font-black text-zinc-550 mb-1.5 uppercase tracking-widest font-sans">CEP</label>
                      <div className="relative">
                        <input {...register('cep')}
                          value={cepValue || ''} onChange={e => handleCepChange(e.target.value)}
                          placeholder="00000-000"
                          className="w-full px-4 py-3.5 rounded-xl border border-zinc-900 bg-zinc-950/60 text-white placeholder-zinc-700 outline-none transition-all duration-300 focus:border-[var(--gold)] focus:bg-zinc-900/40 focus:ring-4 focus:ring-[#4D9EFF]/10 text-sm font-sans" />
                        {cepLoading && (
                          <div className="absolute right-3 top-1/2 -translate-y-1/2">
                            <div className="w-4 h-4 border-2 border-t-transparent rounded-full animate-spin" style={{ borderColor: 'var(--gold)', borderTopColor: 'transparent' }} />
                          </div>
                        )}
                      </div>
                    </div>
                    <Field label="Número" placeholder="123" {...register('number')} />
                  </div>
                  {addressPreview && (
                    <p className="text-[11px] leading-relaxed text-zinc-400 font-sans">
                      📍 {addressPreview}{numberValue ? `, ${numberValue}` : ''}
                    </p>
                  )}
                  <Field label="Endereço" placeholder="Rua das Flores, 123" {...register('address')} />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field label="Bairro" placeholder="Centro" {...register('neighborhood')} />
                    <Field label="Cidade" placeholder="São Paulo" {...register('city')} />
                  </div>
                  <Field label="Estado" placeholder="SP" {...register('state')} />
                </Section>

                <Section title="Sobre a barbearia">
                  <div>
                    <label className="block text-[10px] font-black text-zinc-500 mb-1.5 uppercase tracking-widest font-sans">Descrição</label>
                    <textarea
                      {...register('description')}
                      rows={3}
                      placeholder="Fale sobre sua barbearia, diferenciais, experiência..."
                      className="w-full px-4 py-3.5 rounded-xl border border-zinc-900 bg-zinc-950/60 text-white placeholder-zinc-700 outline-none resize-none text-sm transition-all focus:border-[var(--gold)] focus:bg-zinc-900/40 focus:ring-4 focus:ring-[#4D9EFF]/10 font-sans"
                    />
                  </div>
                  <Field label="Especialidades" placeholder="Degradê, barba, coloração..." {...register('specialties')} />
                </Section>

                <motion.button
                  whileHover={{ scale: 1.015 }}
                  whileTap={{ scale: 0.985 }}
                  type="submit"
                  disabled={isSubmitting || saveEndereco.isPending}
                  className="w-full py-4 rounded-xl text-xs font-black uppercase tracking-widest text-black flex items-center justify-center gap-2 cursor-pointer shadow-lg hover:shadow-[var(--gold)]/10 transition-all border-none"
                  style={{
                    background: 'linear-gradient(135deg, var(--gold), var(--gold-deep))',
                    boxShadow: '0 10px 25px -5px rgba(77, 158, 255, 0.25)'
                  }}
                >
                  <Save size={15} /> 
                  <span>{isSubmitting || saveEndereco.isPending ? 'Salvando...' : 'Salvar informações'}</span>
                </motion.button>
              </form>
            )}

            {/* ── ABA HORÁRIOS ── */}
            {tab === 'horarios' && (
              <div className="space-y-4">
                <div className="rounded-[28px] bg-zinc-950/60 border border-zinc-900 p-5 backdrop-blur-xl shadow-xl relative overflow-hidden">
                  <div className="absolute top-0 left-[20%] right-[20%] h-[1px]" style={{
                    background: 'linear-gradient(90deg, transparent, rgba(77, 158, 255, 0.15), transparent)',
                  }} />
                  <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed font-sans">
                    Configure os dias e horários em que você atende — com quantos períodos precisar (ex: manhã e tarde, com o almoço no meio). Os clientes só verão slots nos dias marcados como <strong style={{ color: 'var(--gold)' }}>aberto</strong>.
                  </p>
                </div>

                {availError && (
                  <div className="bg-red-500/10 border border-red-500/20 rounded-[24px] p-5">
                    <p className="text-xs sm:text-sm text-red-400 font-bold font-sans">Não foi possível carregar seus horários. Recarregue a página e tente de novo.</p>
                  </div>
                )}

                {!availError && (
                  <WeeklyAvailabilityEditor
                    mode="general"
                    days={availData}
                    isLoading={loadingAvail}
                    saving={saveHorarios.isPending}
                    onSave={days => saveHorarios.mutate(days)}
                  />
                )}

                <div className="mt-6 pt-2">
                  <SchedulingExceptionsPanel mode="general" />
                </div>

                <Section title="Abertura da operação">
                  <div
                    onClick={() => toggleAllowProfessionalsOpen.mutate(!(allowProfessionalsData?.allow ?? false))}
                    className="flex items-center gap-4 p-4 sm:p-5 rounded-[24px] border-2 cursor-pointer transition-all duration-300"
                    style={{
                      borderColor: allowProfessionalsData?.allow ? 'var(--gold)' : 'var(--line)',
                      background: allowProfessionalsData?.allow ? 'var(--gold-soft)' : 'transparent',
                    }}
                  >
                    <div className="flex-1 min-w-0 font-sans">
                      <p className="font-black text-white text-xs sm:text-sm uppercase tracking-wider">Profissionais podem abrir/fechar a operação</p>
                      <p className="text-[10px] sm:text-xs text-zinc-550 mt-0.5">
                        Se ligado, qualquer profissional da equipe pode abrir e fechar a jornada do dia sozinho, sem precisar de você ou da recepção.
                      </p>
                    </div>
                    <div className="w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors"
                      style={{
                        borderColor: allowProfessionalsData?.allow ? 'var(--gold)' : 'var(--line)',
                        backgroundColor: allowProfessionalsData?.allow ? 'var(--gold)' : 'transparent',
                      }}
                    >
                      {allowProfessionalsData?.allow && <Check size={11} className="text-black stroke-[3]" />}
                    </div>
                  </div>
                </Section>
              </div>
            )}

            {/* ── ABA PAGAMENTOS ── */}
            {tab === 'pagamentos' && (
              <div className="space-y-4">
                <div className="rounded-[28px] bg-zinc-950/60 border border-zinc-900 p-5 backdrop-blur-xl shadow-xl relative overflow-hidden">
                  <div className="absolute top-0 left-[20%] right-[20%] h-[1px]" style={{
                    background: 'linear-gradient(90deg, transparent, rgba(77, 158, 255, 0.15), transparent)',
                  }} />
                  <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed font-sans">
                    Defina quais formas de pagamento você aceita. Os clientes verão essas opções ao pagar.
                  </p>
                </div>

                <Section title="Métodos aceitos">
                  {[
                    { key: 'acceptsPix',  label: 'Pix',              sub: 'Aprovação imediata, 24h por dia', icon: <QrCode    size={20} className="text-green-450" />, bg: 'bg-green-500/10 border border-green-500/20' },
                    { key: 'acceptsCard', label: 'Cartão de crédito/débito', sub: 'Visa, Mastercard, Elo',  icon: <CreditCard size={20} className="text-blue-450" />,  bg: 'bg-blue-500/10 border border-blue-500/20'  },
                    { key: 'acceptsCash', label: 'Dinheiro',          sub: 'Pagamento presencial',           icon: <Banknote  size={20} style={{ color: 'var(--gold)' }} />, bg: 'bg-[#4D9EFF]/10 border border-[#4D9EFF]/20' },
                  ].map(m => {
                    const isSelected = payment[m.key as keyof typeof payment];
                    return (
                      <div key={m.key}
                        onClick={() => setPayment(p => ({ ...p, [m.key]: !p[m.key as keyof typeof p] }))}
                        className={`flex items-center gap-4.5 p-4 sm:p-5 rounded-[24px] border-2 cursor-pointer transition-all duration-300 ${
                          isSelected
                            ? 'bg-[var(--gold-soft)] shadow-lg'
                            : 'border-zinc-900 hover:border-zinc-800 bg-transparent'
                        }`}
                        style={{
                          borderColor: isSelected ? 'var(--gold)' : undefined,
                          boxShadow: isSelected ? `0 8px 25px -5px rgba(77, 158, 255, 0.15)` : 'none'
                        }}
                      >
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${m.bg}`}>
                          {m.icon}
                        </div>
                        <div className="flex-1 min-w-0 font-sans">
                          <p className="font-black text-white text-xs sm:text-sm uppercase tracking-wider">{m.label}</p>
                          <p className="text-[10px] sm:text-xs text-zinc-550 mt-0.5">{m.sub}</p>
                        </div>
                        <div className="w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors"
                          style={{
                            borderColor: isSelected ? 'var(--gold)' : 'var(--line)',
                            backgroundColor: isSelected ? 'var(--gold)' : 'transparent'
                          }}
                        >
                          {isSelected && <Check size={11} className="text-black stroke-[3]" />}
                        </div>
                      </div>
                    );
                  })}
                </Section>

                {payment.acceptsPix && (
                  <Section title="Chave Pix">
                    <p className="text-[10px] text-zinc-550 -mt-2 leading-relaxed">
                      Informe sua chave Pix para que o QR Code gerado para os clientes use sua chave real.
                    </p>
                    <Field
                      label="Chave Pix (CPF, e-mail, telefone ou chave aleatória)"
                      placeholder="Ex: 11999999999 ou seu@email.com"
                      value={payment.pixKey}
                      onChange={e => setPayment(p => ({ ...p, pixKey: e.target.value }))}
                    />
                  </Section>
                )}

                {!payment.acceptsPix && !payment.acceptsCard && !payment.acceptsCash && (
                  <div className="bg-red-500/10 border border-red-500/20 rounded-[24px] p-5">
                    <p className="text-xs sm:text-sm text-red-400 font-bold font-sans">
                      ⚠️ Ative pelo menos uma forma de pagamento.
                    </p>
                  </div>
                )}

                <motion.button
                  whileHover={{ scale: 1.015 }}
                  whileTap={{ scale: 0.985 }}
                  onClick={() => savePagamentos.mutate()}
                  disabled={savePagamentos.isPending || (!payment.acceptsPix && !payment.acceptsCard && !payment.acceptsCash)}
                  className="w-full py-4 rounded-xl text-xs font-black uppercase tracking-widest text-black flex items-center justify-center gap-2 cursor-pointer shadow-lg hover:shadow-[var(--gold)]/10 transition-all border-none disabled:opacity-40"
                  style={{
                    background: 'linear-gradient(135deg, var(--gold), var(--gold-deep))',
                    boxShadow: '0 10px 25px -5px rgba(77, 158, 255, 0.25)'
                  }}
                >
                  <Save size={15} /> 
                  <span>{savePagamentos.isPending ? 'Salvando...' : 'Salvar formas de pagamento'}</span>
                </motion.button>
              </div>
            )}

            {/* ── ABA FOTOS ── */}
            {tab === 'fotos' && (
              <div className="space-y-4">
                {/* Foto de perfil */}
                <Section title="Foto de perfil">
                  <div className="flex items-center gap-5 flex-wrap">
                    {user?.profilePhotoUrl ? (
                      <img src={user.profilePhotoUrl} alt="" className="w-20 h-20 rounded-[20px] object-cover border-2 flex-shrink-0 shadow-lg" style={{ borderColor: 'var(--gold-line)' }} />
                    ) : (
                      <div className="w-20 h-20 rounded-[20px] flex items-center justify-center text-white text-3xl font-black flex-shrink-0 shadow-lg"
                        style={{ background: 'linear-gradient(135deg, var(--gold), var(--gold-deep))', color: '#080808' }}>
                        {user?.name?.[0]?.toUpperCase()}
                      </div>
                    )}
                    <div className="flex-1 min-w-[200px]">
                      <p className="text-[11px] leading-relaxed text-zinc-400 mb-3 font-sans">
                        Sua foto aparece no perfil público, no ranking e na busca de barbeiros.
                      </p>
                      <input ref={photoInputRef} type="file" accept="image/*" className="hidden" onChange={handleProfilePhoto} />
                      <button
                        onClick={() => photoInputRef.current?.click()}
                        disabled={uploadingPhoto}
                        className="px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-wider bg-zinc-900 border border-zinc-800 hover:bg-zinc-850 text-white transition-all flex items-center gap-2 cursor-pointer shadow-md disabled:opacity-50"
                      >
                        <Camera size={13} style={{ color: 'var(--gold)' }} />
                        <span>{user?.profilePhotoUrl ? 'Trocar foto' : 'Adicionar foto'}</span>
                      </button>
                    </div>
                  </div>
                </Section>

                {/* Galeria */}
                <Section title="Galeria de fotos">
                  <p className="text-[11px] leading-relaxed text-zinc-400 -mt-2">
                    Fotos do seu trabalho aparecem no seu perfil público para atrair clientes.
                  </p>
                  <div className="grid grid-cols-3 gap-3.5 pt-2">
                    {(profile?.photos ?? []).map((p: any) => (
                      <div key={p.id} className="relative group aspect-square rounded-2xl overflow-hidden border border-zinc-900 shadow-md">
                        <img src={p.url} alt="" className="w-full h-full object-cover" />
                        <button
                          onClick={() => handleDeletePhoto(p.id)}
                          className="absolute top-2 right-2 w-7 h-7 bg-red-650 hover:bg-red-600 text-white rounded-full items-center justify-center hidden group-hover:flex transition-all shadow-xl border-none cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                    <button
                      onClick={() => galleryInputRef.current?.click()}
                      disabled={uploadingGallery}
                      className="aspect-square border-2 border-dashed border-zinc-850 rounded-2xl flex flex-col items-center justify-center gap-2 text-zinc-550 hover:border-[var(--gold)] hover:text-white transition-colors bg-zinc-900/10 cursor-pointer"
                    >
                      {uploadingGallery ? (
                        <div className="w-5 h-5 border-2 border-[var(--gold)] border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <>
                          <ImagePlus size={20} style={{ color: 'var(--gold)' }} />
                          <span className="text-[9px] font-black uppercase tracking-wider">Adicionar</span>
                        </>
                      )}
                    </button>
                  </div>
                  <input ref={galleryInputRef} type="file" accept="image/*" className="hidden" onChange={handleGalleryPhoto} />
                </Section>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

// ─── sub-componentes ─────────────────────────────────────────────────────────
function TabBtn({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`px-5 py-2.5 rounded-xl text-xs font-semibold uppercase tracking-wider transition-all flex items-center gap-2 relative z-10 border-none bg-transparent ${active ? 'text-black font-black' : 'text-zinc-400 hover:text-white'}`}
      style={{
        color: active ? 'var(--bg)' : undefined
      }}
    >
      {active && (
        <motion.div
          layoutId="settingsTab"
          className="absolute inset-0 rounded-xl -z-10"
          style={{
            backgroundColor: 'var(--gold)',
            boxShadow: '0 4px 15px rgba(77, 158, 255, 0.25)'
          }}
          transition={{ type: 'spring', damping: 22, stiffness: 220 }}
        />
      )}
      {icon}
      <span>{label}</span>
    </button>
  );
}

function Field({ label, placeholder, ...rest }: { label: string; placeholder?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="font-sans">
      <label className="block text-[10px] font-black text-zinc-550 mb-1.5 uppercase tracking-widest font-sans">{label}</label>
      <input
        placeholder={placeholder}
        {...rest}
        className="w-full px-4 py-3.5 rounded-xl border border-zinc-900 bg-zinc-950/60 text-white placeholder-zinc-700 outline-none transition-all duration-300 focus:border-[var(--gold)] focus:bg-zinc-900/40 focus:ring-4 focus:ring-[#4D9EFF]/10 text-sm font-sans"
      />
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-[28px] bg-zinc-950/60 border border-zinc-900 backdrop-blur-xl p-5 sm:p-6 mb-4 space-y-4 shadow-xl relative overflow-hidden font-sans hover:border-zinc-850 transition-colors duration-300">
      <div className="absolute top-0 left-[20%] right-[20%] h-[1px]" style={{
        background: 'linear-gradient(90deg, transparent, rgba(77, 158, 255, 0.15), transparent)',
      }} />
      <h2 className="font-black text-white text-xs sm:text-sm uppercase tracking-wider font-sans">{title}</h2>
      {children}
    </div>
  );
}