import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { X, Loader2, UserPlus } from 'lucide-react';
import { barbersApi, appointmentsApi } from '../../api/services';
import { getErrorMessage } from '../../api/client';
import { ProfessionalPicker } from './ProfessionalPicker';
import type { Service, Appointment } from '../../types';
import toast from 'react-hot-toast';

// Entrega 3, Bloco 2.15/2.16 — walk-in/encaixe compartilhado entre dono/recepção e profissional.
// O contexto muda só o necessário: Reception permite escolher o profissional e usa o endpoint
// de dono/recepção; Professional fixa o próprio profissional (não mostra o seletor) e usa o
// endpoint /professional-walkin, que já resolve o profissional pelo token no backend.
// Ainda falta migrar DashboardPage/AgendaPage pra este componente — Bloco 4.21.
type WalkInContext = 'Reception' | 'Professional';

interface Props {
  context: WalkInContext;
  barberProfileId: string;
  professionals?: { id: string; name: string; photoUrl?: string }[];
  onClose: () => void;
  onCreated: (appointment: Appointment) => void;
}

export function WalkInModal({ context, barberProfileId, professionals, onClose, onCreated }: Props) {
  const [serviceId, setServiceId] = useState('');
  const [professionalId, setProfessionalId] = useState<string | null>(null);
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');

  const { data: services, isLoading: loadingServices } = useQuery({
    queryKey: ['barber-services', barberProfileId],
    queryFn: () => barbersApi.getServices(barberProfileId) as Promise<Service[]>,
  });

  const createMutation = useMutation({
    mutationFn: () => context === 'Professional'
      ? appointmentsApi.professionalCreateWalkIn({
          clientName: clientName.trim(),
          clientPhone: clientPhone.trim() || undefined,
          serviceId,
        })
      : appointmentsApi.createWalkIn({
          clientName: clientName.trim(),
          clientPhone: clientPhone.trim() || undefined,
          serviceId,
          professionalId: professionalId ?? undefined,
        }),
    onSuccess: (appt) => {
      toast.success(context === 'Professional' ? 'Atendimento iniciado!' : 'Encaixe criado!');
      onCreated(appt);
    },
    onError: (err: any) => toast.error(getErrorMessage(err, 'Erro ao criar encaixe.')),
  });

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
            <h2 className="text-sm font-bold text-white">{context === 'Professional' ? 'Novo atendimento' : 'Novo encaixe (walk-in)'}</h2>
          </div>
          <button onClick={onClose} className="text-zinc-500 hover:text-white p-1">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">Nome do cliente</label>
            <input
              type="text" value={clientName} onChange={e => setClientName(e.target.value)} placeholder="Nome"
              className="w-full px-3 py-2.5 rounded-xl border border-zinc-800 bg-zinc-900 text-white text-sm focus:outline-none focus:border-amber-500"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">Telefone (opcional)</label>
            <input
              type="tel" value={clientPhone} onChange={e => setClientPhone(e.target.value)} placeholder="(11) 99999-9999"
              className="w-full px-3 py-2.5 rounded-xl border border-zinc-800 bg-zinc-900 text-white text-sm focus:outline-none focus:border-amber-500"
            />
          </div>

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

          <button
            type="button"
            disabled={!clientName.trim() || !serviceId || createMutation.isPending}
            onClick={() => createMutation.mutate()}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold uppercase tracking-wider transition-all disabled:opacity-40"
            style={{ background: '#f0b93f', color: '#000' }}
          >
            {createMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : (context === 'Professional' ? 'Iniciar atendimento' : 'Criar encaixe')}
          </button>
        </div>
      </div>
    </div>
  );
}
