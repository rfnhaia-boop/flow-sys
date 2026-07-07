import { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { api } from '../../api/client';
import { usersApi } from '../../api/services';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '../../components/ui/Button';
import { MapPin, Clock, Check, Save, CreditCard, QrCode, Banknote, Camera, ImagePlus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';

// ─── tipos ───────────────────────────────────────────────────────────────────
interface EnderecoForm {
  address: string;
  neighborhood: string;
  city: string;
  state: string;
  whatsApp: string;
  description: string;
  specialties: string;
}

interface DayConfig {
  dayOfWeek: string;
  label: string;
  isWorking: boolean;
  startTime: string;
  endTime: string;
  slotIntervalMinutes: number;
}

const DAYS: { key: string; label: string }[] = [
  { key: 'Monday',    label: 'Segunda-feira' },
  { key: 'Tuesday',  label: 'Terça-feira'   },
  { key: 'Wednesday',label: 'Quarta-feira'  },
  { key: 'Thursday', label: 'Quinta-feira'  },
  { key: 'Friday',   label: 'Sexta-feira'   },
  { key: 'Saturday', label: 'Sábado'        },
  { key: 'Sunday',   label: 'Domingo'       },
];

const defaultDay = (key: string, label: string): DayConfig => ({
  dayOfWeek: key, label,
  isWorking: key !== 'Sunday',
  startTime: '08:00', endTime: '18:00',
  slotIntervalMinutes: 30,
});

// ─── componente ──────────────────────────────────────────────────────────────
export function ConfiguracoesPage() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const photoInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<'endereco' | 'horarios' | 'pagamentos' | 'fotos'>('endereco');
  const [schedule, setSchedule] = useState<DayConfig[]>(DAYS.map(d => defaultDay(d.key, d.label)));
  const [payment, setPayment] = useState({ acceptsPix: true, acceptsCard: true, acceptsCash: true, pixKey: '' });
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);

  // Carrega perfil do barbeiro logado
  const { data: profile, isLoading } = useQuery({
    queryKey: ['barber-profile-me'],
    queryFn: () => api.get('/barbers/me').then(r => r.data),
  });

  // Carrega disponibilidade atual
  const { data: availData } = useQuery({
    queryKey: ['my-availability'],
    queryFn: () => api.get('/availability').then(r => r.data).catch(() => []),
    enabled: tab === 'horarios',
  });

  // Formulário de endereço
  const { register, handleSubmit, reset, formState: { isSubmitting } } = useForm<EnderecoForm>();

  useEffect(() => {
    if (profile) {
      reset({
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

  // Preenche horários com os dados da API
  useEffect(() => {
    if (availData && availData.length > 0) {
      setSchedule(DAYS.map(d => {
        const found = availData.find((a: any) => a.dayOfWeek === d.key);
        if (found) return {
          dayOfWeek: d.key, label: d.label,
          isWorking: found.isWorking,
          startTime: found.startTime,
          endTime: found.endTime,
          slotIntervalMinutes: found.slotIntervalMinutes,
        };
        return defaultDay(d.key, d.label);
      }));
    }
  }, [availData]);

  // Salvar endereço/perfil
  const saveEndereco = useMutation({
    mutationFn: (data: EnderecoForm) => api.put('/barbers/profile', {
      shopName:    profile?.shopName    ?? '',
      barberName:  profile?.barberName  ?? '',
      whatsApp:    data.whatsApp,
      description: data.description,
      specialties: data.specialties,
      address:     data.address,
      city:        data.city,
      neighborhood:data.neighborhood,
      state:       data.state,
    }),
    onSuccess: () => { toast.success('Endereço salvo!'); qc.invalidateQueries({ queryKey: ['barber-profile-me'] }); },
    onError:   () => toast.error('Erro ao salvar endereço.'),
  });

  // Salvar disponibilidade
  const saveHorarios = useMutation({
    mutationFn: () => api.put('/availability', schedule.map(d => ({
      dayOfWeek:           d.dayOfWeek,
      startTime:           d.startTime,
      endTime:             d.endTime,
      slotIntervalMinutes: d.slotIntervalMinutes,
      isWorking:           d.isWorking,
    }))),
    onSuccess: () => { toast.success('Horários salvos!'); qc.invalidateQueries({ queryKey: ['my-availability'] }); },
    onError:   () => toast.error('Erro ao salvar horários.'),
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

  const updateDay = (key: string, field: keyof DayConfig, value: any) =>
    setSchedule(prev => prev.map(d => d.dayOfWeek === key ? { ...d, [field]: value } : d));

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
      <div className="w-8 h-8 border-4 border-amber-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="min-h-screen">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
        <h1 className="text-3xl font-extrabold text-gray-900 dark:text-white mb-6">Configurações</h1>

        {/* Tabs */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-1.5 flex gap-1 mb-6 w-fit">
          <TabBtn active={tab === 'endereco'}   onClick={() => setTab('endereco')}   icon={<MapPin      size={16}/>} label="Endereço & Perfil" />
          <TabBtn active={tab === 'horarios'}   onClick={() => setTab('horarios')}   icon={<Clock       size={16}/>} label="Horários" />
          <TabBtn active={tab === 'pagamentos'} onClick={() => setTab('pagamentos')} icon={<CreditCard  size={16}/>} label="Pagamentos" />
          <TabBtn active={tab === 'fotos'}      onClick={() => setTab('fotos')}      icon={<Camera      size={16}/>} label="Fotos" />
        </div>

        {/* ── ABA ENDEREÇO ── */}
        {tab === 'endereco' && (
          <form onSubmit={handleSubmit(d => saveEndereco.mutate(d))}>
            <Section title="Contato">
              <Field label="WhatsApp *" placeholder="(11) 99999-9999" {...register('whatsApp')} />
            </Section>

            <Section title="Localização">
              <Field label="Endereço" placeholder="Rua das Flores, 123" {...register('address')} />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Bairro" placeholder="Centro" {...register('neighborhood')} />
                <Field label="Cidade" placeholder="São Paulo" {...register('city')} />
              </div>
              <Field label="Estado" placeholder="SP" {...register('state')} />
            </Section>

            <Section title="Sobre a barbearia">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Descrição</label>
                <textarea
                  {...register('description')}
                  rows={3}
                  placeholder="Fale sobre sua barbearia, diferenciais, experiência..."
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none text-sm"
                />
              </div>
              <Field label="Especialidades" placeholder="Degradê, barba, coloração..." {...register('specialties')} />
            </Section>

            <Button type="submit" loading={isSubmitting || saveEndereco.isPending} size="lg" className="w-full mt-2">
              <Save size={16} /> Salvar informações
            </Button>
          </form>
        )}

        {/* ── ABA HORÁRIOS ── */}
        {tab === 'horarios' && (
          <div>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-5">
              Configure os dias e horários em que você atende. Os clientes só verão slots nos dias marcados como <strong>aberto</strong>.
            </p>

            <div className="space-y-3 mb-6">
              {schedule.map(day => (
                <div key={day.dayOfWeek}
                  className={`bg-white dark:bg-gray-800 rounded-2xl border transition-colors p-4 ${day.isWorking ? 'border-amber-200 dark:border-amber-800' : 'border-gray-100 dark:border-gray-700 opacity-60'}`}
                >
                  {/* Linha do dia */}
                  <div className="flex items-center justify-between gap-4 flex-wrap">
                    <div className="flex items-center gap-3">
                      {/* Toggle aberto/fechado */}
                      <button
                        type="button"
                        onClick={() => updateDay(day.dayOfWeek, 'isWorking', !day.isWorking)}
                        className={`relative w-11 h-6 rounded-full transition-colors flex-shrink-0 ${day.isWorking ? 'bg-amber-500' : 'bg-gray-300 dark:bg-gray-600'}`}
                      >
                        <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${day.isWorking ? 'translate-x-5' : 'translate-x-0'}`} />
                      </button>
                      <span className="font-semibold text-gray-900 dark:text-white w-36">{day.label}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${day.isWorking ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400'}`}>
                        {day.isWorking ? 'Aberto' : 'Fechado'}
                      </span>
                    </div>

                    {day.isWorking && (
                      <div className="flex items-center gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          <label className="text-xs text-gray-500 dark:text-gray-400">Das</label>
                          <input
                            type="time"
                            value={day.startTime}
                            onChange={e => updateDay(day.dayOfWeek, 'startTime', e.target.value)}
                            className="px-2 py-1 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                          />
                          <label className="text-xs text-gray-500 dark:text-gray-400">às</label>
                          <input
                            type="time"
                            value={day.endTime}
                            onChange={e => updateDay(day.dayOfWeek, 'endTime', e.target.value)}
                            className="px-2 py-1 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <label className="text-xs text-gray-500 dark:text-gray-400">Intervalo</label>
                          <select
                            value={day.slotIntervalMinutes}
                            onChange={e => updateDay(day.dayOfWeek, 'slotIntervalMinutes', Number(e.target.value))}
                            className="px-2 py-1 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                          >
                            <option value={15}>15 min</option>
                            <option value={20}>20 min</option>
                            <option value={30}>30 min</option>
                            <option value={45}>45 min</option>
                            <option value={60}>60 min</option>
                          </select>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Ação rápida: copiar horário para todos os dias */}
            <div className="bg-amber-50 dark:bg-amber-900/20 rounded-2xl p-4 mb-6 flex items-center justify-between gap-3 flex-wrap">
              <div>
                <p className="text-sm font-medium text-amber-800 dark:text-amber-300">Ação rápida</p>
                <p className="text-xs text-amber-600 dark:text-amber-400">Copiar horário da Segunda para todos os dias abertos</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const seg = schedule.find(d => d.dayOfWeek === 'Monday');
                  if (!seg) return;
                  setSchedule(prev => prev.map(d =>
                    d.isWorking ? { ...d, startTime: seg.startTime, endTime: seg.endTime, slotIntervalMinutes: seg.slotIntervalMinutes } : d
                  ));
                  toast.success('Horário copiado!');
                }}
                className="text-sm font-medium text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-900/40 px-4 py-2 rounded-xl hover:bg-amber-200 dark:hover:bg-amber-900/60 transition-colors flex items-center gap-1"
              >
                <Check size={14} /> Copiar para todos
              </button>
            </div>

            <Button onClick={() => saveHorarios.mutate()} loading={saveHorarios.isPending} size="lg" className="w-full">
              <Save size={16} /> Salvar horários
            </Button>
          </div>
        )}

        {/* ── ABA PAGAMENTOS ── */}
        {tab === 'pagamentos' && (
          <div>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-5">
              Defina quais formas de pagamento você aceita. Os clientes verão essas opções ao pagar.
            </p>

            <Section title="Métodos aceitos">
              {[
                { key: 'acceptsPix',  label: 'Pix',              sub: 'Aprovação imediata, 24h por dia', icon: <QrCode    size={20} className="text-green-600" />, bg: 'bg-green-50 dark:bg-green-900/20' },
                { key: 'acceptsCard', label: 'Cartão de crédito/débito', sub: 'Visa, Mastercard, Elo',  icon: <CreditCard size={20} className="text-blue-600" />,  bg: 'bg-blue-50 dark:bg-blue-900/20'  },
                { key: 'acceptsCash', label: 'Dinheiro',          sub: 'Pagamento presencial',           icon: <Banknote  size={20} className="text-amber-600" />, bg: 'bg-amber-50 dark:bg-amber-900/20' },
              ].map(m => (
                <div key={m.key}
                  onClick={() => setPayment(p => ({ ...p, [m.key]: !p[m.key as keyof typeof p] }))}
                  className={`flex items-center gap-4 p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                    payment[m.key as keyof typeof payment]
                      ? 'border-amber-400 dark:border-amber-600 bg-amber-50/50 dark:bg-amber-900/10'
                      : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                  }`}
                >
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${m.bg}`}>
                    {m.icon}
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-gray-900 dark:text-white text-sm">{m.label}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{m.sub}</p>
                  </div>
                  <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors ${
                    payment[m.key as keyof typeof payment]
                      ? 'border-amber-500 bg-amber-500'
                      : 'border-gray-300 dark:border-gray-600'
                  }`}>
                    {payment[m.key as keyof typeof payment] && <Check size={12} className="text-white" />}
                  </div>
                </div>
              ))}
            </Section>

            {payment.acceptsPix && (
              <Section title="Chave Pix">
                <p className="text-xs text-gray-500 dark:text-gray-400 -mt-2">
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
              <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-2xl p-4 mb-4">
                <p className="text-sm text-red-700 dark:text-red-400 font-medium">
                  ⚠️ Ative pelo menos uma forma de pagamento.
                </p>
              </div>
            )}

            <Button
              onClick={() => savePagamentos.mutate()}
              loading={savePagamentos.isPending}
              disabled={!payment.acceptsPix && !payment.acceptsCard && !payment.acceptsCash}
              size="lg"
              className="w-full mt-2"
            >
              <Save size={16} /> Salvar formas de pagamento
            </Button>
          </div>
        )}

        {/* ── ABA FOTOS ── */}
        {tab === 'fotos' && (
          <div className="space-y-5">
            {/* Foto de perfil */}
            <Section title="Foto de perfil">
              <div className="flex items-center gap-5">
                {user?.profilePhotoUrl ? (
                  <img src={user.profilePhotoUrl} alt="" className="w-20 h-20 rounded-2xl object-cover ring-2 ring-amber-400 flex-shrink-0" />
                ) : (
                  <div className="w-20 h-20 rounded-2xl bg-amber-400 flex items-center justify-center text-white text-3xl font-bold flex-shrink-0">
                    {user?.name?.[0]?.toUpperCase()}
                  </div>
                )}
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
                    Sua foto aparece no perfil público, no ranking e na busca de barbeiros.
                  </p>
                  <input ref={photoInputRef} type="file" accept="image/*" className="hidden" onChange={handleProfilePhoto} />
                  <Button size="sm" loading={uploadingPhoto} onClick={() => photoInputRef.current?.click()}>
                    <Camera size={14} /> {user?.profilePhotoUrl ? 'Trocar foto' : 'Adicionar foto'}
                  </Button>
                </div>
              </div>
            </Section>

            {/* Galeria */}
            <Section title="Galeria de fotos">
              <p className="text-xs text-gray-500 dark:text-gray-400 -mt-2">
                Fotos do seu trabalho aparecem no seu perfil público para atrair clientes.
              </p>
              <div className="grid grid-cols-3 gap-3">
                {(profile?.photos ?? []).map((p: any) => (
                  <div key={p.id} className="relative group aspect-square">
                    <img src={p.url} alt="" className="w-full h-full object-cover rounded-xl" />
                    <button
                      onClick={() => handleDeletePhoto(p.id)}
                      className="absolute top-1 right-1 w-6 h-6 bg-red-500 text-white rounded-full items-center justify-center hidden group-hover:flex transition-all"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
                <button
                  onClick={() => galleryInputRef.current?.click()}
                  disabled={uploadingGallery}
                  className="aspect-square border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-xl flex flex-col items-center justify-center gap-2 text-gray-400 hover:border-amber-400 hover:text-amber-500 transition-colors"
                >
                  {uploadingGallery ? (
                    <div className="w-5 h-5 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <ImagePlus size={20} />
                      <span className="text-xs">Adicionar</span>
                    </>
                  )}
                </button>
              </div>
              <input ref={galleryInputRef} type="file" accept="image/*" className="hidden" onChange={handleGalleryPhoto} />
            </Section>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── sub-componentes ─────────────────────────────────────────────────────────
function TabBtn({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button onClick={onClick} className={`px-5 py-2 rounded-xl text-sm font-medium transition-all flex items-center gap-2 ${active ? 'bg-amber-500 text-white shadow-md' : 'text-gray-500 dark:text-gray-400 hover:text-gray-700'}`}>
      {icon}{label}
    </button>
  );
}

function Field({ label, placeholder, ...rest }: { label: string; placeholder?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">{label}</label>
      <input
        placeholder={placeholder}
        {...rest}
        className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm"
      />
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-sm border border-gray-100 dark:border-gray-700 p-6 mb-4 space-y-4">
      <h2 className="font-bold text-gray-900 dark:text-white text-base">{title}</h2>
      {children}
    </div>
  );
}
