import { useMemo, useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { format } from 'date-fns';
import { X, Loader2, UserPlus, Search, CheckCircle2, XCircle } from 'lucide-react';
import { barbersApi, appointmentsApi } from '../../api/services';
import { getErrorMessage } from '../../api/client';
import { ProfessionalPicker } from './ProfessionalPicker';
import type { Service, Appointment, BookingClient } from '../../types';
import toast from 'react-hot-toast';

// Entrega 3, Bloco 2.15/2.16/4.21 — walk-in/encaixe compartilhado entre dono/recepção e
// profissional, com opção de "Atender agora" ou "Agendar" (mesmo bloco "Quando" do
// Dashboard/Agenda). O contexto muda só o necessário: Reception permite escolher o
// profissional e usa os endpoints de dono/recepção; Professional fixa o próprio
// profissional (não mostra o seletor) e usa os endpoints /professional-walkin e
// /professional-scheduled, que já resolvem o profissional pelo token no backend.
type WalkInContext = 'Reception' | 'Professional';
type WhenMode = 'now' | 'schedule';

interface Props {
  context: WalkInContext;
  barberProfileId: string;
  professionals?: { id: string; name: string; photoUrl?: string }[];
  onClose: () => void;
  onCreated: (appointment: Appointment, whenMode: WhenMode) => void;
  initialMode?: WhenMode;
}

export function WalkInModal({ context, barberProfileId, professionals, onClose, onCreated, initialMode }: Props) {
  const [serviceId, setServiceId] = useState('');
  const [professionalId, setProfessionalId] = useState<string | null>(null);
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [showClientResults, setShowClientResults] = useState(false);
  const [whenMode, setWhenMode] = useState<WhenMode>(initialMode ?? 'now');
  const [scheduleDate, setScheduleDate] = useState('');
  const [scheduleTime, setScheduleTime] = useState('');

  const { data: services, isLoading: loadingServices } = useQuery({
    queryKey: ['barber-services', barberProfileId],
    queryFn: () => barbersApi.getServices(barberProfileId) as Promise<Service[]>,
  });

  // Bloco "seletor de cliente existente" — lista os clientes já atendidos (pela barbearia no
  // contexto Reception, ou por esse profissional no contexto Professional) pra buscar/selecionar
  // em vez de redigitar nome/telefone toda vez. Filtro é client-side (lista pequena, sem debounce).
  const { data: existingClients } = useQuery({
    queryKey: ['booking-clients', context, barberProfileId],
    queryFn: () => context === 'Professional' ? appointmentsApi.getProfessionalBookingClients() : appointmentsApi.getBookingClients(),
  });

  const filteredClients = useMemo(() => {
    const term = clientName.trim().toLowerCase();
    if (!term || !existingClients) return [];
    return existingClients
      .filter(c => c.name.toLowerCase().includes(term) || (c.phone ?? '').includes(term))
      .slice(0, 6);
  }, [clientName, existingClients]);

  function selectExistingClient(c: BookingClient) {
    setSelectedClientId(c.clientProfileId);
    setClientName(c.name);
    setClientPhone(c.phone ?? '');
    setShowClientResults(false);
  }

  function clearSelectedClient() {
    setSelectedClientId(null);
    setClientName('');
    setClientPhone('');
  }

  const { data: availableSlots, isLoading: loadingSlots } = useQuery({
    queryKey: ['walkin-slots', barberProfileId, serviceId, scheduleDate, professionalId],
    queryFn: () => appointmentsApi.getSlots(barberProfileId, serviceId, scheduleDate, professionalId ?? undefined),
    enabled: whenMode === 'schedule' && !!serviceId && !!scheduleDate,
  });

  const createMutation = useMutation({
    mutationFn: () => {
      // new Date(...).toISOString() converte o horário local (BRT) digitado pro UTC
      // correto — mandar a string local crua faria o backend interpretar como UTC
      // direto, deslocando o horário em 3h.
      const scheduledAt = whenMode === 'schedule' ? new Date(`${scheduleDate}T${scheduleTime}`).toISOString() : undefined;

      if (context === 'Professional') {
        return whenMode === 'schedule'
          ? appointmentsApi.professionalCreateScheduled({
              clientName: clientName.trim(),
              clientPhone: clientPhone.trim() || undefined,
              serviceId,
              scheduledAt: scheduledAt!,
            })
          : appointmentsApi.professionalCreateWalkIn({
              clientName: clientName.trim(),
              clientPhone: clientPhone.trim() || undefined,
              serviceId,
            });
      }

      return whenMode === 'schedule'
        ? appointmentsApi.createScheduledForClient({
            clientName: clientName.trim(),
            clientPhone: clientPhone.trim() || undefined,
            serviceId,
            scheduledAt: scheduledAt!,
            professionalId: professionalId ?? undefined,
          })
        : appointmentsApi.createWalkIn({
            clientName: clientName.trim(),
            clientPhone: clientPhone.trim() || undefined,
            serviceId,
            professionalId: professionalId ?? undefined,
          });
    },
    onSuccess: (appt) => {
      toast.success(whenMode === 'schedule' ? 'Agendamento criado!' : (context === 'Professional' ? 'Atendimento iniciado!' : 'Encaixe criado!'));
      onCreated(appt, whenMode);
    },
    onError: (err: any) => toast.error(getErrorMessage(err, 'Erro ao criar encaixe.')),
  });

  const canSubmit = !!clientName.trim() && !!serviceId && (whenMode === 'now' || (!!scheduleDate && !!scheduleTime));

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.7)' }} onClick={onClose}>
      <div
        className="w-full max-w-md rounded-3xl p-6 max-h-[90vh] overflow-y-auto"
        style={{ background: '#141414', border: '1px solid rgba(255,255,255,0.08)' }}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <UserPlus size={16} className="text-amber-400" />
            <h2 className="text-sm font-bold text-white">
              {whenMode === 'schedule' ? 'Agendar horário' : (context === 'Professional' ? 'Novo atendimento' : 'Novo encaixe (walk-in)')}
            </h2>
          </div>
          <button onClick={onClose} className="text-zinc-500 hover:text-white p-1">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500">Cliente</label>
              {selectedClientId && (
                <button
                  type="button"
                  onClick={clearSelectedClient}
                  className="flex items-center gap-1 text-[10px] font-semibold text-zinc-500 hover:text-red-400 transition-colors"
                >
                  <XCircle size={12} /> Limpar / novo cliente
                </button>
              )}
            </div>

            {selectedClientId ? (
              <div
                className="flex items-center gap-2 px-3 py-2.5 rounded-xl"
                style={{ background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.3)' }}
              >
                <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{clientName}</p>
                  <p className="text-[10px] text-emerald-400">Cliente existente selecionado{clientPhone ? ` · ${clientPhone}` : ''}</p>
                </div>
              </div>
            ) : (
              <div className="relative">
                <div className="relative">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
                  <input
                    type="text"
                    value={clientName}
                    onChange={e => { setClientName(e.target.value); setShowClientResults(true); }}
                    onFocus={() => setShowClientResults(true)}
                    onBlur={() => setTimeout(() => setShowClientResults(false), 150)}
                    placeholder="Buscar ou digitar nome do cliente"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-zinc-800 bg-zinc-900 text-white text-sm focus:outline-none focus:border-amber-500"
                  />
                </div>

                {showClientResults && filteredClients.length > 0 && (
                  <div
                    className="absolute z-10 mt-1 w-full rounded-xl overflow-hidden max-h-48 overflow-y-auto"
                    style={{ background: '#1a1a1a', border: '1px solid rgba(255,255,255,0.08)' }}
                  >
                    {filteredClients.map(c => (
                      <button
                        key={c.clientProfileId}
                        type="button"
                        onClick={() => selectExistingClient(c)}
                        className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left hover:bg-white/[0.06] transition-colors"
                      >
                        <span className="text-sm text-white truncate">{c.name}</span>
                        {c.phone && <span className="text-[11px] text-zinc-500 shrink-0">{c.phone}</span>}
                      </button>
                    ))}
                  </div>
                )}

                {clientName.trim() && (
                  <p className="mt-1.5 text-[10px] text-zinc-500">
                    {filteredClients.length > 0 ? 'Selecione um cliente existente ou continue digitando para criar um novo.' : 'Nenhum cliente existente encontrado — será criado um novo.'}
                  </p>
                )}
              </div>
            )}
          </div>

          {!selectedClientId && (
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">Telefone (opcional)</label>
              <input
                type="tel" value={clientPhone} onChange={e => setClientPhone(e.target.value)} placeholder="(11) 99999-9999"
                className="w-full px-3 py-2.5 rounded-xl border border-zinc-800 bg-zinc-900 text-white text-sm focus:outline-none focus:border-amber-500"
              />
            </div>
          )}

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">Serviço</label>
            {loadingServices ? (
              <p className="text-xs text-zinc-500">Carregando...</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {services?.map(s => (
                  <button
                    key={s.id} type="button" onClick={() => setServiceId(s.id)}
                    className="px-3 py-2 rounded-xl text-xs font-semibold transition-all"
                    style={{
                      background: serviceId === s.id ? 'rgba(217,169,73,0.15)' : 'rgba(255,255,255,0.04)',
                      border: `1px solid ${serviceId === s.id ? 'rgba(217,169,73,0.4)' : 'rgba(255,255,255,0.08)'}`,
                      color: serviceId === s.id ? '#f0b93f' : '#d4d4d8',
                    }}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {context === 'Reception' && (
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">Profissional</label>
              <ProfessionalPicker
                professionals={professionals ?? []}
                value={professionalId}
                onChange={setProfessionalId}
                allowNoneLabel="Sem preferência"
              />
            </div>
          )}

          <div className="rounded-xl border border-zinc-800 bg-white/[0.015] p-3">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-2">Quando</label>
            <div className="flex gap-2 p-1 rounded-lg bg-zinc-900 border border-zinc-800">
              <button
                type="button"
                onClick={() => setWhenMode('now')}
                className="flex-1 py-2 rounded-md text-xs font-bold uppercase tracking-widest transition-all"
                style={{
                  background: whenMode === 'now' ? '#f0b93f' : 'transparent',
                  color: whenMode === 'now' ? '#000' : '#a1a1aa',
                }}
              >
                Atender agora
              </button>
              <button
                type="button"
                onClick={() => setWhenMode('schedule')}
                className="flex-1 py-2 rounded-md text-xs font-bold uppercase tracking-widest transition-all"
                style={{
                  background: whenMode === 'schedule' ? '#f0b93f' : 'transparent',
                  color: whenMode === 'schedule' ? '#000' : '#a1a1aa',
                }}
              >
                Agendar
              </button>
            </div>

            {whenMode === 'schedule' && (
              <div className="mt-3">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">Data</label>
                <input
                  type="date"
                  value={scheduleDate}
                  onChange={e => { setScheduleDate(e.target.value); setScheduleTime(''); }}
                  min={format(new Date(), 'yyyy-MM-dd')}
                  className="w-full px-3 py-2.5 rounded-xl border border-zinc-800 bg-zinc-900 text-white text-sm focus:outline-none focus:border-amber-500"
                />

                {serviceId && scheduleDate && (
                  <div className="mt-3">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">Horário</label>
                    {loadingSlots ? (
                      <p className="text-xs text-zinc-500 flex items-center gap-2"><Loader2 size={12} className="animate-spin" /> Buscando horários...</p>
                    ) : !availableSlots || availableSlots.length === 0 ? (
                      <p className="text-xs text-zinc-500">Nenhum horário disponível nesse dia.</p>
                    ) : (
                      <div className="flex gap-2 flex-wrap max-h-32 overflow-y-auto">
                        {availableSlots.map(slot => {
                          const slotTime = format(new Date(slot.dateTime), 'HH:mm');
                          const active = scheduleTime === slotTime;
                          return (
                            <button
                              key={slot.dateTime}
                              type="button"
                              onClick={() => setScheduleTime(slotTime)}
                              className="px-3 py-1.5 rounded-lg text-xs font-bold transition-all"
                              style={{
                                background: active ? '#f0b93f' : 'rgba(255,255,255,0.04)',
                                color: active ? '#000' : '#d4d4d8',
                                border: `1px solid ${active ? '#f0b93f' : 'rgba(255,255,255,0.08)'}`,
                              }}
                            >
                              {slotTime}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={!canSubmit || createMutation.isPending}
            onClick={() => createMutation.mutate()}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold uppercase tracking-wider transition-all disabled:opacity-40"
            style={{ background: '#f0b93f', color: '#000' }}
          >
            {createMutation.isPending
              ? <Loader2 size={16} className="animate-spin" />
              : whenMode === 'schedule' ? 'Agendar' : (context === 'Professional' ? 'Iniciar atendimento' : 'Criar encaixe')}
          </button>
        </div>
      </div>
    </div>
  );
}
