import { useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Loader2, Calendar, Users, DollarSign, TrendingUp, Clock, User, ImagePlus, X, Camera, KeyRound, CheckCircle2, RotateCcw, Percent, CalendarClock, Scissors } from 'lucide-react';
import { professionalsApi, availabilityApi } from '../../api/services';
import { WeeklyAvailabilityEditor } from '../../components/availability/WeeklyAvailabilityEditor';
import { SchedulingExceptionsPanel } from '../../components/availability/SchedulingExceptionsPanel';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import toast from 'react-hot-toast';

export function ProfessionalDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [accessModalOpen, setAccessModalOpen] = useState(false);
  const [accessEmail, setAccessEmail] = useState('');
  const [accessPassword, setAccessPassword] = useState('');
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetPassword, setResetPassword] = useState('');

  const { data: stats, isLoading } = useQuery({
    queryKey: ['professional-stats', id],
    queryFn: () => professionalsApi.getStats(id!),
    enabled: !!id,
  });

  const { data: access } = useQuery({
    queryKey: ['professional-access', id],
    queryFn: () => professionalsApi.getAccess(id!),
    enabled: !!id,
  });

  const createAccessMutation = useMutation({
    mutationFn: () => professionalsApi.createAccess(id!, accessEmail.trim(), accessPassword),
    onSuccess: () => {
      toast.success('Acesso criado! Anote a senha pra passar pro profissional.');
      qc.invalidateQueries({ queryKey: ['professional-access', id] });
    },
    onError: (err: any) => toast.error(err?.response?.data || 'Erro ao criar acesso.'),
  });

  const resetPasswordMutation = useMutation({
    mutationFn: () => professionalsApi.resetPassword(id!, resetPassword),
    onSuccess: () => {
      toast.success('Senha redefinida! Passe a nova senha pro profissional.');
      setResetModalOpen(false);
      setResetPassword('');
    },
    onError: (err: any) => toast.error(err?.response?.data || 'Erro ao redefinir senha.'),
  });

  const { data: photos } = useQuery({
    queryKey: ['professional-photos', id],
    queryFn: () => professionalsApi.getPhotos(id!),
    enabled: !!id,
  });

  const uploadMutation = useMutation({
    mutationFn: (file: File) => professionalsApi.uploadPhoto(id!, file),
    onSuccess: () => { toast.success('Foto adicionada!'); qc.invalidateQueries({ queryKey: ['professional-photos', id] }); },
    onError: () => toast.error('Erro ao subir foto.'),
  });

  const deletePhotoMutation = useMutation({
    mutationFn: (photoId: string) => professionalsApi.deletePhoto(id!, photoId),
    onSuccess: () => { toast.success('Foto removida.'); qc.invalidateQueries({ queryKey: ['professional-photos', id] }); },
    onError: () => toast.error('Erro ao remover foto.'),
  });

  const { data: serviceCommissions } = useQuery({
    queryKey: ['professional-service-commissions', id],
    queryFn: () => professionalsApi.getServiceCommissions(id!),
    enabled: !!id,
  });

  const [overrideDrafts, setOverrideDrafts] = useState<Record<string, string>>({});

  const setCommissionMutation = useMutation({
    mutationFn: ({ serviceId, percent }: { serviceId: string; percent: number | null }) =>
      professionalsApi.setServiceCommission(id!, serviceId, percent),
    onSuccess: () => { toast.success('Comissão atualizada.'); qc.invalidateQueries({ queryKey: ['professional-service-commissions', id] }); },
    onError: () => toast.error('Erro ao salvar comissão.'),
  });

  const { data: disabledServices } = useQuery({
    queryKey: ['professional-disabled-services', id],
    queryFn: () => professionalsApi.getDisabledServices(id!),
    enabled: !!id,
  });

  const setServiceEnabledMutation = useMutation({
    mutationFn: ({ serviceId, enabled }: { serviceId: string; enabled: boolean }) =>
      professionalsApi.setServiceEnabled(id!, serviceId, enabled),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['professional-disabled-services', id] }),
    onError: () => toast.error('Erro ao atualizar serviço.'),
  });

  const { data: availabilityDays, isLoading: loadingAvailability, isError: availabilityError } = useQuery({
    queryKey: ['professional-availability', id],
    queryFn: () => availabilityApi.getProfessional(id!),
    enabled: !!id,
  });

  const saveAvailabilityMutation = useMutation({
    mutationFn: (days: import('../../types').SetAvailabilityDay[]) => availabilityApi.setProfessional(id!, days),
    onSuccess: () => { toast.success('Horário individual atualizado.'); qc.invalidateQueries({ queryKey: ['professional-availability', id] }); },
    onError: (err: any) => toast.error(err?.response?.data || 'Erro ao salvar horário.'),
  });

  const restoreAvailabilityMutation = useMutation({
    mutationFn: () => availabilityApi.deleteProfessionalOverrides(id!),
    onSuccess: () => { toast.success('Horário voltou a seguir a grade geral da barbearia.'); qc.invalidateQueries({ queryKey: ['professional-availability', id] }); },
    onError: () => toast.error('Erro ao restaurar horário.'),
  });

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="animate-spin" size={28} style={{ color: 'var(--text-faint)' }} />
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p style={{ color: 'var(--text-faint)' }}>Profissional não encontrado.</p>
      </div>
    );
  }

  const cards = [
    { label: 'Atendimentos (mês)', value: stats.completedThisMonth, icon: Calendar, color: '#4D9EFF' },
    { label: 'Faturamento (mês)', value: `R$ ${stats.revenueThisMonth.toFixed(2)}`, icon: DollarSign, color: '#2FBF71' },
    { label: 'Clientes atendidos', value: stats.clientsServed, icon: Users, color: '#378ADD' },
    { label: 'Faturamento total', value: `R$ ${stats.revenueTotal.toFixed(2)}`, icon: TrendingUp, color: '#c9a35a' },
  ];

  return (
    <div className="min-h-screen pt-24 pb-16 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center gap-3 mb-8">
          <button
            onClick={() => navigate('/profissionais')}
            className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 transition-all hover:opacity-80"
            style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}
          >
            <ArrowLeft size={16} style={{ color: 'var(--text)' }} />
          </button>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <User size={16} className="text-[#4D9EFF]" />
              <span className="text-[10px] font-black uppercase tracking-widest text-[#4D9EFF]">Profissional</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white">{stats.professionalName}</h1>
          </div>
        </div>

        {/* Stat cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          {cards.map((c, i) => (
            <motion.div
              key={c.label}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className="rounded-2xl p-4"
              style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', backdropFilter: 'blur(12px)' }}
            >
              <c.icon size={16} style={{ color: c.color }} className="mb-2" />
              <p className="text-lg font-black text-white">{c.value}</p>
              <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-faint)' }}>{c.label}</p>
            </motion.div>
          ))}
        </div>

        {/* Acesso individual */}
        <div className="mb-6 rounded-2xl p-4 flex items-center justify-between gap-3" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}>
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: access?.hasAccess ? 'rgba(47,191,113,0.15)' : 'rgba(77,158,255,0.15)' }}>
              {access?.hasAccess ? <CheckCircle2 size={16} style={{ color: '#2FBF71' }} /> : <KeyRound size={16} style={{ color: '#4D9EFF' }} />}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-white">{access?.hasAccess ? 'Acesso próprio ativo' : 'Sem acesso próprio ainda'}</p>
              <p className="text-[11px] truncate" style={{ color: 'var(--text-faint)' }}>
                {access?.hasAccess ? access.email : 'Crie um login pra ele entrar na própria área'}
              </p>
            </div>
          </div>
          {!access?.hasAccess ? (
            <button
              onClick={() => setAccessModalOpen(true)}
              className="flex-shrink-0 text-[11px] font-black uppercase tracking-wider px-3 py-2 rounded-lg transition-all"
              style={{ background: '#4D9EFF', color: '#fff' }}
            >
              Criar acesso
            </button>
          ) : (
            <button
              onClick={() => setResetModalOpen(true)}
              className="flex-shrink-0 flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider px-3 py-2 rounded-lg transition-all"
              style={{ background: 'rgba(255,255,255,0.06)', color: 'var(--text-muted)', border: '1px solid rgba(255,255,255,0.1)' }}
            >
              <RotateCcw size={12} /> Redefinir senha
            </button>
          )}
        </div>

        {/* Comissão por serviço */}
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-3">
            <Percent size={14} style={{ color: '#c9a35a' }} />
            <h2 className="text-sm font-bold text-white">Comissão por serviço</h2>
          </div>
          <p className="text-[11px] mb-3" style={{ color: 'var(--text-faint)' }}>
            Por padrão esse profissional ganha {stats.serviceCommissionPercent}% em qualquer serviço. Defina uma taxa diferente pra um serviço específico se precisar.
          </p>
          {!serviceCommissions?.length ? (
            <div className="rounded-2xl p-6 text-center" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)' }}>
              <p className="text-xs" style={{ color: 'var(--text-faint)' }}>Nenhum serviço cadastrado ainda.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {serviceCommissions.map(sc => {
                const draft = overrideDrafts[sc.serviceId];
                const value = draft !== undefined ? draft : (sc.overridePercent != null ? String(sc.overridePercent) : '');
                return (
                  <div key={sc.serviceId} className="flex items-center gap-3 rounded-xl p-3" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-white truncate">{sc.serviceName}</p>
                      <p className="text-[10px]" style={{ color: 'var(--text-faint)' }}>R$ {sc.servicePrice.toFixed(2)}</p>
                    </div>
                    <input
                      value={value}
                      onChange={e => setOverrideDrafts(prev => ({ ...prev, [sc.serviceId]: e.target.value }))}
                      placeholder={`${stats.serviceCommissionPercent}%`}
                      type="number"
                      className="w-20 rounded-lg px-2 py-1.5 text-xs text-center outline-none"
                      style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', color: 'var(--text)' }}
                    />
                    <button
                      disabled={setCommissionMutation.isPending || value === ''}
                      onClick={() => setCommissionMutation.mutate({ serviceId: sc.serviceId, percent: Number(value) })}
                      className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1.5 rounded-lg transition-all disabled:opacity-30 flex-shrink-0"
                      style={{ background: 'rgba(77,158,255,0.15)', color: '#4D9EFF', border: '1px solid rgba(77,158,255,0.3)' }}
                    >
                      Salvar
                    </button>
                    {sc.overridePercent != null && (
                      <button
                        disabled={setCommissionMutation.isPending}
                        onClick={() => { setOverrideDrafts(prev => ({ ...prev, [sc.serviceId]: '' })); setCommissionMutation.mutate({ serviceId: sc.serviceId, percent: null }); }}
                        title="Voltar pra taxa padrão"
                        className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 transition-all disabled:opacity-30"
                        style={{ background: 'rgba(255,255,255,0.06)', color: 'var(--text-faint)', border: '1px solid rgba(255,255,255,0.1)' }}
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Serviços que atende */}
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-3">
            <Scissors size={14} style={{ color: '#c9a35a' }} />
            <h2 className="text-sm font-bold text-white">Serviços que atende</h2>
          </div>
          <p className="text-[11px] mb-3" style={{ color: 'var(--text-faint)' }}>
            Por padrão esse profissional atende todos os serviços da barbearia. Desative os que ele não faz — o cliente não vai poder escolher ele pra esses serviços.
          </p>
          {!disabledServices?.length ? (
            <div className="rounded-2xl p-6 text-center" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)' }}>
              <p className="text-xs" style={{ color: 'var(--text-faint)' }}>Nenhum serviço cadastrado ainda.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {disabledServices.map(ds => (
                <div key={ds.serviceId} className="flex items-center gap-3 rounded-xl p-3" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-white truncate">{ds.serviceName}</p>
                    <p className="text-[10px]" style={{ color: 'var(--text-faint)' }}>R$ {ds.servicePrice.toFixed(2)}</p>
                  </div>
                  <button
                    type="button"
                    disabled={setServiceEnabledMutation.isPending}
                    onClick={() => setServiceEnabledMutation.mutate({ serviceId: ds.serviceId, enabled: !ds.enabled })}
                    className="relative w-11 h-6 rounded-full flex-shrink-0 transition-all disabled:opacity-40"
                    style={{ background: ds.enabled ? 'rgba(47,191,113,0.35)' : 'rgba(255,255,255,0.1)' }}
                  >
                    <span
                      className="absolute top-0.5 w-5 h-5 rounded-full transition-all"
                      style={{ left: ds.enabled ? '22px' : '2px', background: ds.enabled ? '#2FBF71' : 'var(--text-faint)' }}
                    />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Horário individual */}
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-3">
            <CalendarClock size={14} style={{ color: '#4D9EFF' }} />
            <h2 className="text-sm font-bold text-white">Horário individual</h2>
          </div>
          <p className="text-[11px] mb-3" style={{ color: 'var(--text-faint)' }}>
            Por padrão esse profissional segue a grade geral da barbearia. Personalize um dia aqui só se ele tiver um horário diferente.
          </p>
          {availabilityError ? (
            <div className="rounded-2xl p-4 text-center" style={{ background: 'rgba(255,80,80,0.08)', border: '1px solid rgba(255,80,80,0.25)' }}>
              <p className="text-xs" style={{ color: '#ff8080' }}>Erro ao carregar horário individual. Tente recarregar a página.</p>
            </div>
          ) : (
            <WeeklyAvailabilityEditor
              mode="professional"
              days={availabilityDays}
              isLoading={loadingAvailability}
              saving={saveAvailabilityMutation.isPending}
              onSave={days => saveAvailabilityMutation.mutate(days)}
              onRestoreAll={() => restoreAvailabilityMutation.mutate()}
              restoringAll={restoreAvailabilityMutation.isPending}
            />
          )}

          <div className="mt-8 pt-6 border-t border-white/10">
            <SchedulingExceptionsPanel mode="professional" professionalId={id} />
          </div>
        </div>

        {/* Portfólio */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Camera size={14} style={{ color: '#4D9EFF' }} />
              <h2 className="text-sm font-bold text-white">Portfólio</h2>
              <span className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: 'rgba(255,255,255,0.06)', color: 'var(--text-faint)' }}>{photos?.length || 0}</span>
            </div>
            <button
              onClick={() => fileRef.current?.click()}
              disabled={uploadMutation.isPending}
              className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider px-3 py-1.5 rounded-lg transition-all disabled:opacity-50"
              style={{ background: 'rgba(77,158,255,0.15)', color: '#4D9EFF', border: '1px solid rgba(77,158,255,0.3)' }}
            >
              {uploadMutation.isPending ? <Loader2 size={12} className="animate-spin" /> : <ImagePlus size={12} />}
              Adicionar foto
            </button>
            <input
              ref={fileRef} type="file" accept="image/*" className="hidden"
              onChange={e => { const f = e.target.files?.[0]; if (f) uploadMutation.mutate(f); }}
            />
          </div>
          {!photos?.length ? (
            <div className="rounded-2xl p-6 text-center" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)' }}>
              <p className="text-xs" style={{ color: 'var(--text-faint)' }}>Sem fotos ainda. Adicione trabalhos desse profissional pra clientes verem ao escolher.</p>
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {photos.map(photo => (
                <div key={photo.id} className="relative aspect-square rounded-xl overflow-hidden group" style={{ border: '1px solid rgba(255,255,255,0.1)' }}>
                  <img src={photo.url} alt="" className="w-full h-full object-cover" />
                  <button
                    onClick={() => { if (confirm('Remover essa foto?')) deletePhotoMutation.mutate(photo.id); }}
                    className="absolute top-1 right-1 w-6 h-6 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                    style={{ background: 'rgba(0,0,0,0.7)' }}
                  >
                    <X size={12} className="text-white" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Próximos atendimentos */}
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-3">
            <Clock size={14} style={{ color: '#4D9EFF' }} />
            <h2 className="text-sm font-bold text-white">Próximos atendimentos</h2>
            <span className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: 'rgba(255,255,255,0.06)', color: 'var(--text-faint)' }}>{stats.upcomingCount}</span>
          </div>
          {stats.upcoming.length === 0 ? (
            <div className="rounded-2xl p-6 text-center" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)' }}>
              <p className="text-xs" style={{ color: 'var(--text-faint)' }}>Nenhum agendamento futuro pra esse profissional.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {stats.upcoming.map(a => (
                <div key={a.id} className="flex items-center gap-3 rounded-xl p-3" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}>
                  <div className="text-center w-14 flex-shrink-0">
                    <p className="text-sm font-bold text-white">{format(new Date(a.scheduledAt), 'dd/MM')}</p>
                    <p className="text-[10px]" style={{ color: 'var(--text-faint)' }}>{format(new Date(a.scheduledAt), 'HH:mm')}</p>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-white truncate">{a.clientName || 'Cliente'}</p>
                    <p className="text-[10px] truncate" style={{ color: 'var(--text-faint)' }}>{a.serviceName}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Últimos atendimentos concluídos */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <Calendar size={14} style={{ color: '#2FBF71' }} />
            <h2 className="text-sm font-bold text-white">Últimos concluídos</h2>
          </div>
          {stats.recentCompleted.length === 0 ? (
            <div className="rounded-2xl p-6 text-center" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)' }}>
              <p className="text-xs" style={{ color: 'var(--text-faint)' }}>Ainda sem atendimentos finalizados.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {stats.recentCompleted.map(a => (
                <div key={a.id} className="flex items-center gap-3 rounded-xl p-3" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}>
                  <div className="text-center w-20 flex-shrink-0">
                    <p className="text-[11px] font-bold text-white">{format(new Date(a.scheduledAt), "dd 'de' MMM", { locale: ptBR })}</p>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-white truncate">{a.clientName || 'Cliente'}</p>
                    <p className="text-[10px] truncate" style={{ color: 'var(--text-faint)' }}>{a.serviceName}</p>
                  </div>
                  <p className="text-xs font-black flex-shrink-0" style={{ color: '#2FBF71' }}>R$ {a.price.toFixed(2)}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* MODAL: CRIAR ACESSO */}
      <AnimatePresence>
        {accessModalOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 glass-modal-backdrop z-[150] flex items-center justify-center p-4" onClick={() => setAccessModalOpen(false)}>
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-sm glass-modal rounded-[24px] flex flex-col overflow-hidden"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-center justify-between p-5 border-b border-white/[0.04]">
                <h2 className="text-base font-bold" style={{ color: 'var(--text)' }}>Criar acesso</h2>
                <button onClick={() => setAccessModalOpen(false)} className="w-8 h-8 flex items-center justify-center rounded-full bg-white/[0.04] text-zinc-400 hover:text-white border border-white/[0.06]">
                  <X size={14} />
                </button>
              </div>

              <div className="p-5 space-y-4">
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Crie um e-mail e senha pra {stats.professionalName} entrar na própria área. Anote a senha antes de fechar — ela não fica salva em nenhum outro lugar.
                </p>
                <div>
                  <label className="text-[10px] uppercase tracking-widest font-black mb-2 block" style={{ color: 'var(--text-faint)' }}>E-mail</label>
                  <input
                    value={accessEmail}
                    onChange={e => setAccessEmail(e.target.value)}
                    placeholder="profissional@email.com"
                    type="email"
                    className="w-full rounded-xl px-4 py-3 text-sm outline-none transition-colors"
                    style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', color: 'var(--text)' }}
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase tracking-widest font-black mb-2 block" style={{ color: 'var(--text-faint)' }}>Senha</label>
                  <input
                    value={accessPassword}
                    onChange={e => setAccessPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    type="text"
                    className="w-full rounded-xl px-4 py-3 text-sm outline-none transition-colors"
                    style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', color: 'var(--text)' }}
                  />
                </div>
              </div>

              <div className="p-5 border-t border-white/[0.04]">
                <button
                  disabled={!accessEmail.trim() || accessPassword.length < 6 || createAccessMutation.isPending}
                  onClick={() => createAccessMutation.mutate(undefined, { onSuccess: () => setAccessModalOpen(false) })}
                  className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all disabled:opacity-40"
                  style={{ background: '#4D9EFF', color: '#fff' }}
                >
                  {createAccessMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : 'Criar acesso'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODAL: REDEFINIR SENHA */}
      <AnimatePresence>
        {resetModalOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 glass-modal-backdrop z-[150] flex items-center justify-center p-4" onClick={() => setResetModalOpen(false)}>
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-sm glass-modal rounded-[24px] flex flex-col overflow-hidden"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-center justify-between p-5 border-b border-white/[0.04]">
                <h2 className="text-base font-bold" style={{ color: 'var(--text)' }}>Redefinir senha</h2>
                <button onClick={() => setResetModalOpen(false)} className="w-8 h-8 flex items-center justify-center rounded-full bg-white/[0.04] text-zinc-400 hover:text-white border border-white/[0.06]">
                  <X size={14} />
                </button>
              </div>

              <div className="p-5 space-y-4">
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Defina uma senha nova pra {stats.professionalName}. A senha não fica salva em nenhum lugar que você possa consultar depois — anote antes de fechar.
                </p>
                <div>
                  <label className="text-[10px] uppercase tracking-widest font-black mb-2 block" style={{ color: 'var(--text-faint)' }}>Nova senha</label>
                  <input
                    value={resetPassword}
                    onChange={e => setResetPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    type="text"
                    className="w-full rounded-xl px-4 py-3 text-sm outline-none transition-colors"
                    style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', color: 'var(--text)' }}
                  />
                </div>
              </div>

              <div className="p-5 border-t border-white/[0.04]">
                <button
                  disabled={resetPassword.length < 6 || resetPasswordMutation.isPending}
                  onClick={() => resetPasswordMutation.mutate()}
                  className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all disabled:opacity-40"
                  style={{ background: '#4D9EFF', color: '#fff' }}
                >
                  {resetPasswordMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : 'Salvar nova senha'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}