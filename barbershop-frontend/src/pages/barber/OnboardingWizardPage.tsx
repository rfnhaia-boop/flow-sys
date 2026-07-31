import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { barbersApi, servicesApi, availabilityApi, professionalsApi } from '../../api/services';
import { getErrorMessage } from '../../api/client';
import { WeeklyAvailabilityEditor } from '../../components/availability/WeeklyAvailabilityEditor';
import { GlassButton } from '../../components/ui/glass-button';
import type { SetAvailabilityDay } from '../../types';
import { Loader2, Check, User, Users, Trash2, KeyRound } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';

const STEPS = [
  'Dados da barbearia',
  'Horário de funcionamento',
  'Serviços',
  'Forma de pagamento',
  'Equipe',
  'Revisão'
];

const STEP_IMAGES = [
  '/onboarding/onboarding_shop.png',
  '/onboarding/onboarding_hours.png',
  '/onboarding/onboarding_services.png',
  '/onboarding/onboarding_payment.png',
  '/onboarding/onboarding_team.png',
  '/onboarding/onboarding_review.png',
];

interface DraftService { name: string; price: string; durationMinutes: string }
interface DraftProfessional { name: string; phone: string; email: string; password: string; created: boolean; id?: string }

export function OnboardingWizardPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [step, setStep] = useState(0);

  const [profileForm, setProfileForm] = useState({
    shopName: '', barberName: '', whatsApp: '', address: '', city: '', state: '', neighborhood: '',
  });
  const [availabilityDays, setAvailabilityDays] = useState<SetAvailabilityDay[] | null>(null);
  const [draftServices, setDraftServices] = useState<DraftService[]>([{ name: '', price: '', durationMinutes: '30' }]);
  const [createdServiceCount, setCreatedServiceCount] = useState(0);
  const [payment, setPayment] = useState({ acceptsPix: true, acceptsCard: true, acceptsCash: true, pixKey: '' });
  const [teamMode, setTeamMode] = useState<'solo' | 'team' | null>(null);
  const [professionals, setProfessionals] = useState<DraftProfessional[]>([]);

  const saveProfileMutation = useMutation({
    mutationFn: () => barbersApi.updateProfile({
      shopName: profileForm.shopName, barberName: profileForm.barberName, whatsApp: profileForm.whatsApp,
      address: profileForm.address, city: profileForm.city, state: profileForm.state, neighborhood: profileForm.neighborhood,
      acceptsPix: true, acceptsCard: true, acceptsCash: true,
    }),
  });

  const saveAvailabilityMutation = useMutation({
    mutationFn: (days: SetAvailabilityDay[]) => availabilityApi.setGeneral(days),
  });

  const createServiceMutation = useMutation({
    mutationFn: (s: DraftService) => servicesApi.create({ name: s.name.trim(), price: Number(s.price), durationMinutes: Number(s.durationMinutes), category: 'Geral' }),
  });

  const savePaymentMutation = useMutation({
    mutationFn: () => barbersApi.updateProfile({
      shopName: profileForm.shopName, barberName: profileForm.barberName, whatsApp: profileForm.whatsApp,
      address: profileForm.address, city: profileForm.city, state: profileForm.state, neighborhood: profileForm.neighborhood,
      acceptsPix: payment.acceptsPix, acceptsCard: payment.acceptsCard, acceptsCash: payment.acceptsCash, pixKey: payment.pixKey || null,
    }),
  });

  const createProfessionalMutation = useMutation({
    mutationFn: (p: DraftProfessional) => professionalsApi.create({ name: p.name.trim(), phone: p.phone.trim() || undefined }),
  });

  const createAccessMutation = useMutation({
    mutationFn: ({ id, email, password }: { id: string; email: string; password: string }) =>
      professionalsApi.createAccess(id, email, password),
  });

  const completeMutation = useMutation({
    mutationFn: (isSoloOperation: boolean) => barbersApi.completeOnboarding(isSoloOperation),
    onSuccess: (result) => {
      qc.setQueryData(['onboarding-status'], result);
      toast.success('Tudo pronto! Sua barbearia já está operando.');
      navigate('/dashboard');
    },
    onError: () => toast.error('Erro ao concluir configuração.'),
  });

  const canAdvance = (): boolean => {
    switch (step) {
      case 0: return !!profileForm.shopName.trim() && !!profileForm.barberName.trim() && !!profileForm.whatsApp.trim();
      case 1: return true;
      case 2: return draftServices.some(s => s.name.trim() && Number(s.price) > 0 && Number(s.durationMinutes) > 0);
      case 3: return payment.acceptsPix || payment.acceptsCard || payment.acceptsCash;
      case 4: return teamMode === 'solo' || (teamMode === 'team' && professionals.length > 0 && professionals.every(p => p.name.trim().length > 0));
      default: return true;
    }
  };

  const advanceBlockedMessage = (): string | null => {
    switch (step) {
      case 0: return 'Preencha nome da barbearia, seu nome e WhatsApp para continuar.';
      case 2: return 'Cadastre pelo menos um serviço (nome, preço e duração) para continuar.';
      case 3: return 'Selecione ao menos uma forma de pagamento para continuar.';
      case 4: return teamMode === null
        ? 'Escolha se você atende sozinho ou tem equipe.'
        : 'Preencha o nome de cada profissional adicionado (ou remova as linhas vazias) para continuar.';
      default: return null;
    }
  };

  const goNext = async () => {
    if (!canAdvance()) {
      toast.error(advanceBlockedMessage() ?? 'Preencha os campos obrigatórios para continuar.');
      return;
    }
    try {
      if (step === 0) {
        await saveProfileMutation.mutateAsync();
      } else if (step === 1) {
        if (availabilityDays) await saveAvailabilityMutation.mutateAsync(availabilityDays);
      } else if (step === 2) {
        const toCreate = draftServices.filter(s => s.name.trim() && Number(s.price) > 0 && Number(s.durationMinutes) > 0);
        for (const s of toCreate) await createServiceMutation.mutateAsync(s);
        setCreatedServiceCount(c => c + toCreate.length);
      } else if (step === 3) {
        await savePaymentMutation.mutateAsync();
      } else if (step === 4) {
        if (teamMode === 'team') {
          for (let i = 0; i < professionals.length; i++) {
            if (!professionals[i].created) {
              const row = professionals[i];
              const created = await createProfessionalMutation.mutateAsync(row);
              if (row.email.trim() && row.password.trim()) {
                await createAccessMutation.mutateAsync({ id: created.id, email: row.email.trim(), password: row.password });
              }
              // Atualiza o estado local para marcar como cadastrado
              updateProfessionalRow(i, { ...row, created: true, id: created.id });
            }
          }
        }
      } else if (step === 5) {
        await completeMutation.mutateAsync(teamMode === 'solo');
        return;
      }
      setStep(s => s + 1);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao salvar esta etapa. Tente de novo.'));
    }
  };

  const addProfessionalRow = () => setProfessionals(p => [...p, { name: '', phone: '', email: '', password: '', created: false }]);
  const removeProfessionalRow = (i: number) => setProfessionals(p => p.filter((_, idx) => idx !== i));
  const updateProfessionalRow = (i: number, patch: Partial<DraftProfessional>) =>
    setProfessionals(p => p.map((row, idx) => idx === i ? { ...row, ...patch } : row));

  const createProfessionalRow = async (i: number) => {
    const row = professionals[i];
    if (!row.name.trim()) { toast.error('Nome é obrigatório.'); return; }
    try {
      const created = await createProfessionalMutation.mutateAsync(row);
      let final: DraftProfessional = { ...row, created: true, id: created.id };
      if (row.email.trim() && row.password.trim()) {
        await createAccessMutation.mutateAsync({ id: created.id, email: row.email.trim(), password: row.password });
      }
      updateProfessionalRow(i, final);
      toast.success(`${row.name} cadastrado!`);
    } catch {
      toast.error('Erro ao cadastrar profissional.');
    }
  };

  const isSaving = saveProfileMutation.isPending || saveAvailabilityMutation.isPending || createServiceMutation.isPending
    || savePaymentMutation.isPending || completeMutation.isPending;

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-black font-sans overflow-hidden">
      
      {/* LEFT COLUMN: Contextual side photo with fading transition */}
      <div className="hidden lg:block lg:col-span-5 relative overflow-hidden h-full border-r border-zinc-900 bg-zinc-950">
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, scale: 1.05 }}
            animate={{ opacity: 0.65, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
            className="absolute inset-0 w-full h-full"
          >
            <img
              src={STEP_IMAGES[step]}
              alt="Barbershop Concept"
              className="w-full h-full object-cover"
            />
          </motion.div>
        </AnimatePresence>
        
        {/* Soft overlay gradient */}
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-black" />

        <div className="absolute bottom-10 left-10 right-10 space-y-2 z-10 font-sans">
          <p className="text-[10px] font-black uppercase tracking-[0.25em] text-cyan-400">Parceiro Oficial Flow</p>
          <h2 className="text-2xl font-black text-white uppercase tracking-wider leading-tight">Configurando seu Negócio</h2>
          <p className="text-xs text-zinc-400 font-medium font-sans">Você está a poucos passos de otimizar sua agenda e aumentar seu faturamento com a melhor plataforma.</p>
        </div>
      </div>

      {/* RIGHT COLUMN: Glassmorphic Wizard Form Card */}
      <div className="lg:col-span-7 flex flex-col justify-between p-6 sm:p-12 overflow-y-auto max-h-screen bg-black relative">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] pointer-events-none -z-10" style={{ background: 'radial-gradient(circle, rgba(6,182,212,0.04) 0%, transparent 70%)', filter: 'blur(60px)' }} />

        {/* Wizard content wrapper */}
        <div className="max-w-xl w-full mx-auto space-y-6 pt-6 font-sans">
          
          {/* Progress Indicators */}
          <div className="flex items-center gap-1.5 mb-6">
            {STEPS.map((label, i) => (
              <div key={label} className="flex-1 h-1.5 rounded-full overflow-hidden bg-zinc-900 border border-zinc-950">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    background: i <= step ? 'linear-gradient(135deg, #06b6d4, #0891b2)' : 'transparent',
                    boxShadow: i <= step ? '0 0 10px rgba(6,182,212,0.3)' : 'none'
                  }}
                />
              </div>
            ))}
          </div>

          <div className="space-y-1">
            <span className="text-[9px] font-black uppercase tracking-[0.25em] text-cyan-400">Passo {step + 1} de {STEPS.length}</span>
            <h1 className="text-xl sm:text-2xl font-black text-white uppercase tracking-wider leading-none">{STEPS[step]}</h1>
          </div>

          {/* Form Step Router */}
          <div className="pt-4">
            <AnimatePresence mode="wait">
              <motion.div
                key={step}
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.2 }}
              >
                {step === 0 && (
                  <div className="space-y-4">
                    <Field label="Nome da barbearia" value={profileForm.shopName} onChange={v => setProfileForm(f => ({ ...f, shopName: v }))} placeholder="Ex: Barbearia do Zé" />
                    <Field label="Seu nome (dono/responsável)" value={profileForm.barberName} onChange={v => setProfileForm(f => ({ ...f, barberName: v }))} placeholder="Ex: José Silva" />
                    <Field label="WhatsApp" value={profileForm.whatsApp} onChange={v => setProfileForm(f => ({ ...f, whatsApp: v }))} placeholder="11999999999" />
                    <Field label="Endereço (opcional)" value={profileForm.address} onChange={v => setProfileForm(f => ({ ...f, address: v }))} placeholder="Rua, número" />
                    <div className="grid grid-cols-2 gap-3.5">
                      <Field label="Cidade" value={profileForm.city} onChange={v => setProfileForm(f => ({ ...f, city: v }))} />
                      <Field label="Estado" value={profileForm.state} onChange={v => setProfileForm(f => ({ ...f, state: v }))} placeholder="SP" />
                    </div>
                  </div>
                )}

                {step === 1 && (
                  <div className="rounded-[24px] bg-zinc-950/70 border border-zinc-900 p-5 backdrop-blur-xl">
                    <WeeklyAvailabilityEditor
                      mode="general"
                      days={undefined}
                      hideSaveButton
                      onChange={setAvailabilityDays}
                    />
                  </div>
                )}

                {step === 2 && (
                  <div className="space-y-4">
                    <p className="text-[10px] font-black uppercase tracking-wider text-zinc-500">Selecione e personalize os serviços oferecidos</p>
                    <div className="space-y-3.5 max-h-[50vh] overflow-y-auto pr-1">
                      {draftServices.map((s, i) => (
                        <div key={i} className="grid grid-cols-[1fr,95px,90px] gap-2.5 items-center">
                          <input
                            value={s.name}
                            onChange={e => setDraftServices(list => list.map((row, idx) => idx === i ? { ...row, name: e.target.value } : row))}
                            placeholder="Ex: Corte de cabelo"
                            className="bg-zinc-950/70 border border-zinc-900 rounded-xl px-3.5 py-3 text-sm text-white placeholder:text-zinc-700 focus:outline-none focus:border-cyan-500 transition-colors font-sans"
                          />
                          <input
                            type="number"
                            value={s.price}
                            onChange={e => setDraftServices(list => list.map((row, idx) => idx === i ? { ...row, price: e.target.value } : row))}
                            placeholder="Preço (R$)"
                            className="bg-zinc-950/70 border border-zinc-900 rounded-xl px-3.5 py-3 text-sm text-white placeholder:text-zinc-700 focus:outline-none focus:border-cyan-500 transition-colors font-sans"
                          />
                          <input
                            type="number"
                            value={s.durationMinutes}
                            onChange={e => setDraftServices(list => list.map((row, idx) => idx === i ? { ...row, durationMinutes: e.target.value } : row))}
                            placeholder="Tempo"
                            className="bg-zinc-950/70 border border-zinc-900 rounded-xl px-3.5 py-3 text-sm text-white placeholder:text-zinc-700 focus:outline-none focus:border-cyan-500 transition-colors font-sans"
                          />
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setDraftServices(list => [...list, { name: '', price: '', durationMinutes: '30' }])}
                      className="text-xs font-black text-cyan-400 hover:text-cyan-300 tracking-wider uppercase bg-transparent border-none cursor-pointer mt-1"
                    >
                      + Adicionar outro serviço
                    </button>
                    {createdServiceCount > 0 && <p className="text-xs text-emerald-450 font-bold">{createdServiceCount} serviço(s) já cadastrado(s).</p>}
                  </div>
                )}

                {step === 3 && (
                  <div className="space-y-4">
                    <p className="text-[10px] font-black uppercase tracking-wider text-zinc-500">Quais formas de pagamento você aceita no local?</p>
                    <div className="space-y-3">
                      {([
                        { key: 'acceptsPix' as const, label: 'Pix' },
                        { key: 'acceptsCard' as const, label: 'Cartão de Crédito/Débito' },
                        { key: 'acceptsCash' as const, label: 'Dinheiro' },
                      ]).map(opt => (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => setPayment(p => ({ ...p, [opt.key]: !p[opt.key] }))}
                          className="w-full flex items-center justify-between px-5 py-4 rounded-2xl border text-xs font-black uppercase tracking-widest transition-all cursor-pointer font-sans"
                          style={{
                            background: payment[opt.key] ? 'rgba(6,182,212,0.08)' : 'rgba(39,39,42,0.3)',
                            borderColor: payment[opt.key] ? '#06b6d4' : 'rgba(63,63,70,0.5)',
                            color: payment[opt.key] ? '#06b6d4' : '#a1a1aa',
                          }}
                        >
                          <span>{opt.label}</span>
                          {payment[opt.key] && <Check size={14} className="stroke-[3]" />}
                        </button>
                      ))}
                    </div>
                    {payment.acceptsPix && (
                      <div className="pt-2 animate-fadeIn">
                        <Field label="Chave Pix (opcional)" value={payment.pixKey} onChange={v => setPayment(p => ({ ...p, pixKey: v }))} placeholder="CPF, celular, e-mail..." />
                      </div>
                    )}
                  </div>
                )}

                {step === 4 && (
                  <div className="space-y-4">
                    <div className="flex gap-2 p-1 rounded-2xl bg-zinc-950/70 border border-zinc-900">
                      <button
                        type="button"
                        onClick={() => setTeamMode('solo')}
                        className="flex-1 py-3.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 border-none cursor-pointer"
                        style={{
                          background: teamMode === 'solo' ? '#06b6d4' : 'transparent',
                          color: teamMode === 'solo' ? '#000' : '#71717a'
                        }}
                      >
                        <User size={12} /> Só eu atendo
                      </button>
                      <button
                        type="button"
                        onClick={() => setTeamMode('team')}
                        className="flex-1 py-3.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 border-none cursor-pointer"
                        style={{
                          background: teamMode === 'team' ? '#06b6d4' : 'transparent',
                          color: teamMode === 'team' ? '#000' : '#71717a'
                        }}
                      >
                        <Users size={12} /> Tenho equipe
                      </button>
                    </div>

                    {teamMode === 'team' && (
                      <div className="space-y-3.5 max-h-[45vh] overflow-y-auto pr-1">
                        {professionals.map((p, i) => (
                          <div key={i} className="rounded-2xl border border-zinc-900 bg-zinc-950/50 p-4 space-y-3 relative">
                            <div className="flex items-center gap-2">
                              <input
                                value={p.name}
                                disabled={p.created}
                                onChange={e => updateProfessionalRow(i, { name: e.target.value })}
                                placeholder="Nome do profissional"
                                className="flex-1 bg-zinc-950 border border-zinc-900 rounded-xl px-3 py-2.5 text-xs text-white placeholder:text-zinc-700 focus:outline-none focus:border-cyan-500 font-sans"
                              />
                              <input
                                value={p.phone}
                                disabled={p.created}
                                onChange={e => updateProfessionalRow(i, { phone: e.target.value })}
                                placeholder="Telefone"
                                className="w-32 bg-zinc-950 border border-zinc-900 rounded-xl px-3 py-2.5 text-xs text-white placeholder:text-zinc-700 focus:outline-none focus:border-cyan-500 font-sans"
                              />
                              {!p.created && (
                                <button onClick={() => removeProfessionalRow(i)} className="p-2 text-red-500 hover:text-red-400 bg-transparent border-none cursor-pointer"><Trash2 size={14} /></button>
                              )}
                            </div>
                            {!p.created && (
                              <div className="flex items-center gap-2">
                                <input
                                  value={p.email}
                                  onChange={e => updateProfessionalRow(i, { email: e.target.value })}
                                  placeholder="E-mail de login (opcional)"
                                  className="flex-1 bg-zinc-950 border border-zinc-900 rounded-xl px-3 py-2.5 text-xs text-white placeholder:text-zinc-700 focus:outline-none focus:border-cyan-500 font-sans"
                                />
                                <input
                                  value={p.password}
                                  onChange={e => updateProfessionalRow(i, { password: e.target.value })}
                                  placeholder="Senha"
                                  type="text"
                                  className="w-32 bg-zinc-950 border border-zinc-900 rounded-xl px-3 py-2.5 text-xs text-white placeholder:text-zinc-700 focus:outline-none focus:border-cyan-500 font-sans"
                                />
                              </div>
                            )}
                            {p.created ? (
                              <p className="text-xs text-emerald-450 font-bold flex items-center gap-1"><Check size={12} /> Cadastrado{p.email ? ` — login: ${p.email}` : ''}</p>
                            ) : (
                              <button
                                onClick={() => createProfessionalRow(i)}
                                disabled={createProfessionalMutation.isPending}
                                className="text-xs font-black text-cyan-400 hover:text-cyan-300 uppercase tracking-widest flex items-center gap-1 bg-transparent border-none cursor-pointer"
                              >
                                <KeyRound size={12} /> Salvar Profissional
                              </button>
                            )}
                          </div>
                        ))}
                        <button type="button" onClick={addProfessionalRow} className="text-xs font-black text-cyan-400 hover:text-cyan-300 uppercase tracking-widest bg-transparent border-none cursor-pointer">
                          + Adicionar profissional
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {step === 5 && (
                  <div className="rounded-[28px] bg-zinc-950/70 border border-zinc-900 p-5 space-y-4 backdrop-blur-xl font-sans">
                    <SummaryRow label="Barbearia" value={profileForm.shopName} />
                    <SummaryRow label="Responsável" value={profileForm.barberName} />
                    <SummaryRow label="Serviços cadastrados" value={String(createdServiceCount)} />
                    <SummaryRow label="Pagamento" value={[payment.acceptsPix && 'Pix', payment.acceptsCard && 'Cartão', payment.acceptsCash && 'Dinheiro'].filter(Boolean).join(', ')} />
                    <SummaryRow label="Equipe" value={teamMode === 'solo' ? 'Só o dono atende' : `${professionals.filter(p => p.created).length} profissional(is)`} />
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>

        </div>

        {/* Footer actions */}
        <div className="max-w-xl w-full mx-auto flex items-center justify-between mt-8 border-t border-zinc-900/60 pt-5 font-sans">
          {step > 0 ? (
            <button
              onClick={() => setStep(s => s - 1)}
              className="text-[10px] font-black uppercase tracking-widest text-zinc-500 hover:text-white bg-transparent border-none cursor-pointer"
            >
              Voltar
            </button>
          ) : <span />}
          <GlassButton
            disabled={isSaving}
            onClick={goNext}
            size="sm"
            style={{
              background: canAdvance() ? 'linear-gradient(135deg, #06b6d4, #0891b2)' : 'rgba(255,255,255,0.03)',
              color: canAdvance() ? '#000' : '#71717a',
              border: 'none',
              boxShadow: canAdvance() ? '0 4px 15px rgba(6,182,212,0.25)' : 'none'
            } as any}
            contentClassName="flex items-center gap-2 font-black uppercase tracking-widest text-[10px] px-6"
          >
            {isSaving ? <Loader2 size={12} className="animate-spin" /> : step === STEPS.length - 1 ? 'Concluir Configuração' : 'Continuar'}
          </GlassButton>
        </div>

      </div>

    </div>
  );
}

function Field({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div>
      <label className="text-[10px] text-zinc-550 uppercase tracking-widest font-black mb-2 block">{label}</label>
      <input
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full bg-zinc-950/70 border border-zinc-900 rounded-xl px-4 py-3.5 text-xs sm:text-sm text-white placeholder:text-zinc-700 focus:outline-none focus:border-cyan-500 transition-colors font-sans"
      />
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between border-b border-zinc-900/60 pb-3 text-xs font-sans">
      <span className="text-zinc-500 font-bold uppercase tracking-wider text-[10px]">{label}</span>
      <span className="font-black text-white uppercase tracking-wide">{value || '—'}</span>
    </div>
  );
}
