import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { addDays, format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { AlertCircle, Calendar, CheckCircle2, ChevronRight, Circle, Clock, CreditCard, History, RefreshCw, Scissors, Star, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { appointmentsApi, reviewsApi } from '../../api/services';
import { StarRating } from '../../components/ui/StarRating';
import { Button } from '../../components/ui/Button';
import type { Appointment } from '../../types';

type TabView = 'active' | 'history';

const finalStatuses: Appointment['status'][] = ['Completed', 'Cancelled', 'NoShow'];

const statusCopy: Record<Appointment['status'], { eyebrow: string; title: string; detail: string; tone: string }> = {
  Pending: { eyebrow: 'Confirmação pendente', title: 'Seu horário está em análise', detail: 'A barbearia ainda precisa confirmar este atendimento.', tone: 'text-amber-300 border-amber-400/25 bg-amber-400/10' },
  Confirmed: { eyebrow: 'Agendamento confirmado', title: 'Seu próximo cuidado está reservado', detail: 'Chegue alguns minutos antes para uma experiência mais tranquila.', tone: 'text-emerald-300 border-emerald-400/25 bg-emerald-400/10' },
  InProgress: { eyebrow: 'Atendimento em andamento', title: 'Seu atendimento já começou', detail: 'Acompanhe aqui as atualizações do seu serviço.', tone: 'text-sky-300 border-sky-400/25 bg-sky-400/10' },
  Completed: { eyebrow: 'Atendimento concluído', title: 'Esperamos que tenha gostado', detail: 'Seu histórico fica salvo aqui para quando quiser voltar.', tone: 'text-zinc-300 border-zinc-700 bg-zinc-800/70' },
  Cancelled: { eyebrow: 'Agendamento cancelado', title: 'Este horário foi cancelado', detail: 'Quando quiser, você pode escolher um novo horário.', tone: 'text-rose-300 border-rose-400/25 bg-rose-400/10' },
  NoShow: { eyebrow: 'Atendimento não realizado', title: 'Não houve comparecimento', detail: 'Escolha um novo horário quando estiver pronto.', tone: 'text-zinc-400 border-zinc-700 bg-zinc-900/70' },
};

function getPriorityAppointment(appointments: Appointment[]) {
  return [...appointments].sort((a, b) => {
    const score = (appointment: Appointment) => appointment.status === 'InProgress' ? 0 : appointment.operationalStage === 'Called' ? 1 : appointment.operationalStage === 'Waiting' ? 2 : appointment.operationalStage === 'AwaitingArrival' ? 3 : 4;
    return score(a) - score(b) || new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime();
  })[0];
}

function Timeline({ appointment }: { appointment: Appointment }) {
  const currentStep = appointment.status === 'InProgress' ? 3 : appointment.operationalStage === 'Called' ? 2 : appointment.operationalStage === 'Waiting' ? 1 : appointment.status === 'Confirmed' ? 0 : -1;
  const steps = ['Confirmado', 'Chegada', 'Chamado', 'Em atendimento'];

  return (
    <div className="mt-6 border-t border-white/10 pt-5">
      <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">Acompanhamento do atendimento</p>
      <div className="mt-4 grid grid-cols-4 gap-1" aria-label={`Etapa atual: ${currentStep >= 0 ? steps[currentStep] : 'Aguardando confirmação'}`}>
        {steps.map((step, index) => {
          const done = index <= currentStep;
          return (
            <div key={step} className="min-w-0">
              <div className={`mb-2 h-1 rounded-full ${done ? 'bg-[#c9a35a]' : 'bg-zinc-800'}`} />
              <div className="flex items-center gap-1.5">
                {done ? <CheckCircle2 size={12} className="shrink-0 text-[#c9a35a]" /> : <Circle size={12} className="shrink-0 text-zinc-700" />}
                <span className={`truncate text-[9px] font-bold uppercase tracking-wide ${done ? 'text-zinc-200' : 'text-zinc-600'}`}>{step}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AppointmentActions({ appointment, onPay, onReschedule, onCancel, onReview, cancelling }: {
  appointment: Appointment;
  onPay: () => void;
  onReschedule: () => void;
  onCancel: () => void;
  onReview: () => void;
  cancelling: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-2 pt-5">
      {appointment.status === 'Confirmed' && !appointment.isPaid && <Button size="sm" onClick={onPay}><CreditCard size={14} /> Pagar</Button>}
      {(appointment.status === 'Pending' || appointment.status === 'Confirmed') && <>
        <Button variant="secondary" size="sm" onClick={onReschedule}><RefreshCw size={14} /> Reagendar</Button>
        <Button variant="danger" size="sm" onClick={onCancel} loading={cancelling}><X size={14} /> Cancelar</Button>
      </>}
      {appointment.status === 'Completed' && !appointment.hasReview && <Button size="sm" onClick={onReview}><Star size={14} /> Avaliar</Button>}
    </div>
  );
}

export function AppointmentsPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [tab, setTab] = useState<TabView>('active');
  const [reviewModal, setReviewModal] = useState<Appointment | null>(null);
  const [reviewData, setReviewData] = useState({ rating: 5, comment: '' });
  const [rescheduleModal, setRescheduleModal] = useState<Appointment | null>(null);
  const [newDate, setNewDate] = useState('');
  const [newTime, setNewTime] = useState('');

  const { data: appointments = [], isLoading, isError, refetch } = useQuery({ queryKey: ['my-appointments'], queryFn: appointmentsApi.getMine });
  const cancelMutation = useMutation({
    mutationFn: (id: string) => appointmentsApi.cancel(id),
    onSuccess: () => { toast.success('Agendamento cancelado.'); queryClient.invalidateQueries({ queryKey: ['my-appointments'] }); },
    onError: () => toast.error('Não foi possível cancelar o agendamento.'),
  });
  const rescheduleMutation = useMutation({
    mutationFn: ({ id, scheduledAt }: { id: string; scheduledAt: string }) => appointmentsApi.reschedule(id, scheduledAt),
    onSuccess: () => { toast.success('Reagendamento solicitado!'); setRescheduleModal(null); queryClient.invalidateQueries({ queryKey: ['my-appointments'] }); },
    onError: () => toast.error('Horário indisponível. Tente outro.'),
  });
  const reviewMutation = useMutation({
    mutationFn: () => reviewsApi.create(reviewModal!.id, reviewData),
    onSuccess: () => { toast.success('Avaliação enviada! Obrigado.'); setReviewModal(null); queryClient.invalidateQueries({ queryKey: ['my-appointments'] }); },
    onError: () => toast.error('Não foi possível enviar sua avaliação.'),
  });

  const active = appointments.filter((appointment) => !finalStatuses.includes(appointment.status));
  const history = appointments.filter((appointment) => finalStatuses.includes(appointment.status));
  const priority = getPriorityAppointment(active);
  const shown = tab === 'active' ? active : history;
  const minDate = format(addDays(new Date(), 1), 'yyyy-MM-dd');
  const openReschedule = (appointment: Appointment) => { setRescheduleModal(appointment); setNewDate(''); setNewTime(''); };
  const openPayment = (appointment: Appointment) => navigate('/pagamento', { state: { barberId: appointment.barberProfileId, appointmentId: appointment.id, shopName: appointment.shopName, serviceName: appointment.serviceName, servicePrice: appointment.servicePrice, scheduledAt: appointment.scheduledAt } });
  const handleReschedule = () => {
    if (!rescheduleModal || !newDate || !newTime) return;
    rescheduleMutation.mutate({ id: rescheduleModal.id, scheduledAt: new Date(`${newDate}T${newTime}:00`).toISOString() });
  };

  return (
    <div className="min-h-screen bg-[#050505] text-white">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div><p className="text-[10px] font-black uppercase tracking-[0.3em] text-[#c9a35a]">Área do cliente</p><h1 className="mt-2 text-3xl font-black uppercase tracking-tight sm:text-4xl" style={{ fontFamily: 'var(--font-display), Outfit, sans-serif' }}>Meus agendamentos</h1></div>
          <button onClick={() => refetch()} disabled={isLoading} className="inline-flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900/70 px-4 py-2.5 text-[10px] font-black uppercase tracking-widest text-zinc-300 transition hover:border-[#c9a35a]/50 hover:text-white disabled:opacity-50"><RefreshCw size={13} className={isLoading ? 'animate-spin' : ''} /> Atualizar</button>
        </header>

        {isLoading && <div className="space-y-5" aria-label="Carregando agendamentos">{[1, 2, 3].map((item) => <div key={item} className="h-40 animate-pulse rounded-3xl border border-zinc-900 bg-zinc-900/50" />)}</div>}
        {!isLoading && isError && <div className="rounded-3xl border border-rose-400/20 bg-rose-400/5 px-6 py-12 text-center"><AlertCircle className="mx-auto mb-4 text-rose-300" size={30} /><h2 className="font-black uppercase tracking-wide">Não foi possível carregar seus agendamentos</h2><p className="mt-2 text-sm text-zinc-400">Confira sua conexão e tente novamente.</p><Button className="mt-6" onClick={() => refetch()}><RefreshCw size={14} /> Tentar novamente</Button></div>}
        {!isLoading && !isError && <>
          {priority && <section className="relative mb-6 overflow-hidden rounded-[28px] border border-[#c9a35a]/30 bg-gradient-to-br from-[#201a0d] via-[#11100c] to-[#080808] p-5 shadow-[0_18px_55px_rgba(0,0,0,.38)] sm:p-7">
            <div className="pointer-events-none absolute -right-12 -top-14 h-48 w-48 rounded-full bg-[#c9a35a]/10 blur-3xl" />
            <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
              <div><span className={`inline-flex rounded-full border px-3 py-1 text-[9px] font-black uppercase tracking-[0.17em] ${statusCopy[priority.status].tone}`}>{statusCopy[priority.status].eyebrow}</span><h2 className="mt-4 text-2xl font-black tracking-tight sm:text-3xl" style={{ fontFamily: 'var(--font-display), Outfit, sans-serif' }}>{statusCopy[priority.status].title}</h2><p className="mt-2 max-w-xl text-sm leading-relaxed text-zinc-400">{statusCopy[priority.status].detail}</p></div>
              <div className="rounded-2xl border border-white/10 bg-black/25 px-4 py-3 text-left sm:text-right"><p className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-500">Próximo horário</p><p className="mt-1 text-base font-black text-[#e5c17d]">{format(new Date(priority.scheduledAt), "dd 'de' MMM · HH:mm", { locale: ptBR })}</p></div>
            </div>
            <div className="relative mt-6 grid gap-3 border-t border-white/10 pt-5 text-sm sm:grid-cols-3"><div><p className="text-[9px] font-black uppercase tracking-widest text-zinc-500">Barbearia</p><p className="mt-1 font-bold">{priority.shopName}</p></div><div><p className="text-[9px] font-black uppercase tracking-widest text-zinc-500">Profissional</p><p className="mt-1 font-bold">{priority.professionalName || priority.barberName}</p></div><div><p className="text-[9px] font-black uppercase tracking-widest text-zinc-500">Serviço</p><p className="mt-1 font-bold">{priority.serviceName}</p></div></div>
            <Timeline appointment={priority} />
            <AppointmentActions appointment={priority} onPay={() => openPayment(priority)} onReschedule={() => openReschedule(priority)} onCancel={() => cancelMutation.mutate(priority.id)} onReview={() => { setReviewData({ rating: 5, comment: '' }); setReviewModal(priority); }} cancelling={cancelMutation.isPending} />
          </section>}

          <div className="mb-5 flex gap-2 border-b border-zinc-900 pb-3"><button onClick={() => setTab('active')} className={`rounded-xl px-4 py-2 text-[10px] font-black uppercase tracking-widest transition ${tab === 'active' ? 'bg-[#c9a35a] text-black' : 'text-zinc-500 hover:text-white'}`}><Calendar size={13} className="mr-1.5 inline" /> Ativos {active.length > 0 && `(${active.length})`}</button><button onClick={() => setTab('history')} className={`rounded-xl px-4 py-2 text-[10px] font-black uppercase tracking-widest transition ${tab === 'history' ? 'bg-[#c9a35a] text-black' : 'text-zinc-500 hover:text-white'}`}><History size={13} className="mr-1.5 inline" /> Histórico</button></div>
          {shown.length === 0 ? <div className="rounded-3xl border border-zinc-900 bg-zinc-950/60 px-6 py-16 text-center"><Calendar className="mx-auto mb-4 text-zinc-700" size={34} /><h2 className="font-black uppercase tracking-wide">{tab === 'active' ? 'Nenhum agendamento ativo' : 'Seu histórico ainda está vazio'}</h2><p className="mx-auto mt-2 max-w-sm text-sm text-zinc-500">{tab === 'active' ? 'Escolha uma barbearia e reserve seu próximo horário.' : 'Quando seus atendimentos terminarem, eles aparecerão aqui.'}</p>{tab === 'active' && <Button className="mt-6" onClick={() => navigate('/busca')}>Encontrar uma barbearia <ChevronRight size={14} /></Button>}</div> : <div className="space-y-4">{shown.filter((appointment) => appointment.id !== priority?.id || tab === 'history').map((appointment) => <article key={appointment.id} className="rounded-3xl border border-zinc-900 bg-zinc-950/70 p-5 transition hover:border-zinc-700"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">{statusCopy[appointment.status].eyebrow}</p><h3 className="mt-1 text-lg font-black">{appointment.shopName}</h3><p className="text-sm text-zinc-500">{appointment.professionalName || appointment.barberName} · {appointment.serviceName}</p></div><span className={`rounded-full border px-3 py-1 text-[9px] font-black uppercase tracking-widest ${statusCopy[appointment.status].tone}`}>{appointment.status === 'InProgress' ? 'Em andamento' : statusCopy[appointment.status].eyebrow}</span></div><div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 border-y border-zinc-900 py-4 text-sm text-zinc-400"><span className="inline-flex items-center gap-2"><Calendar size={14} className="text-[#c9a35a]" />{format(new Date(appointment.scheduledAt), "dd 'de' MMM 'de' yyyy", { locale: ptBR })}</span><span className="inline-flex items-center gap-2"><Clock size={14} className="text-[#c9a35a]" />{format(new Date(appointment.scheduledAt), 'HH:mm')} — {format(new Date(appointment.endsAt), 'HH:mm')}</span><span className="inline-flex items-center gap-2"><Scissors size={14} className="text-[#c9a35a]" />R$ {appointment.servicePrice.toFixed(2)}</span></div>{appointment.notes && <p className="mt-4 text-sm italic text-zinc-500">“{appointment.notes}”</p>}<AppointmentActions appointment={appointment} onPay={() => openPayment(appointment)} onReschedule={() => openReschedule(appointment)} onCancel={() => cancelMutation.mutate(appointment.id)} onReview={() => { setReviewData({ rating: 5, comment: '' }); setReviewModal(appointment); }} cancelling={cancelMutation.isPending} /></article>)}</div>}
        </>}
      </div>
      {rescheduleModal && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"><div className="w-full max-w-sm rounded-3xl border border-zinc-800 bg-zinc-950 p-6 shadow-2xl"><h2 className="text-xl font-black">Reagendar</h2><p className="mt-1 text-sm text-zinc-500">{rescheduleModal.shopName} — {rescheduleModal.serviceName}</p><div className="mt-5 space-y-3"><input type="date" min={minDate} value={newDate} onChange={(event) => setNewDate(event.target.value)} className="w-full rounded-xl border border-zinc-800 bg-black px-4 py-3 text-sm text-white" /><input type="time" value={newTime} onChange={(event) => setNewTime(event.target.value)} className="w-full rounded-xl border border-zinc-800 bg-black px-4 py-3 text-sm text-white" /></div><div className="mt-5 flex gap-3"><Button variant="secondary" onClick={() => setRescheduleModal(null)} className="flex-1">Cancelar</Button><Button onClick={handleReschedule} loading={rescheduleMutation.isPending} disabled={!newDate || !newTime} className="flex-1">Confirmar</Button></div></div></div>}
      {reviewModal && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"><div className="w-full max-w-sm rounded-3xl border border-zinc-800 bg-zinc-950 p-6 shadow-2xl"><h2 className="text-xl font-black">Avaliar atendimento</h2><p className="mt-1 text-sm text-zinc-500">{reviewModal.shopName} — {reviewModal.serviceName}</p><div className="my-5 flex justify-center"><StarRating rating={reviewData.rating} size={36} interactive onChange={(rating) => setReviewData((data) => ({ ...data, rating }))} /></div><textarea value={reviewData.comment} onChange={(event) => setReviewData((data) => ({ ...data, comment: event.target.value }))} placeholder="Deixe um comentário (opcional)..." rows={3} className="w-full resize-none rounded-xl border border-zinc-800 bg-black px-4 py-3 text-sm text-white" /><div className="mt-5 flex gap-3"><Button variant="secondary" onClick={() => setReviewModal(null)} className="flex-1">Cancelar</Button><Button onClick={() => reviewMutation.mutate()} loading={reviewMutation.isPending} className="flex-1">Enviar</Button></div></div></div>}
    </div>
  );
}
