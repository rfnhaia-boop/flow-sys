import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { appointmentsApi, reviewsApi } from '../../api/services';
import { format, addDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Calendar, Clock, Scissors, Star, X, CreditCard, CheckCircle, RefreshCw, History } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { StarRating } from '../../components/ui/StarRating';
import toast from 'react-hot-toast';
import type { Appointment } from '../../types';

type TabView = 'active' | 'history';

export function AppointmentsPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [tab, setTab] = useState<TabView>('active');
  const [reviewModal, setReviewModal] = useState<Appointment | null>(null);
  const [reviewData, setReviewData] = useState({ rating: 5, comment: '' });
  const [rescheduleModal, setRescheduleModal] = useState<Appointment | null>(null);
  const [newDate, setNewDate] = useState('');
  const [newTime, setNewTime] = useState('');

  const { data: appointments, isLoading } = useQuery({
    queryKey: ['my-appointments'],
    queryFn: appointmentsApi.getMine,
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => appointmentsApi.cancel(id),
    onSuccess: () => { toast.success('Agendamento cancelado.'); qc.invalidateQueries({ queryKey: ['my-appointments'] }); },
  });

  const rescheduleMutation = useMutation({
    mutationFn: ({ id, dt }: { id: string; dt: string }) => appointmentsApi.reschedule(id, dt),
    onSuccess: () => {
      toast.success('Reagendamento solicitado!');
      setRescheduleModal(null);
      qc.invalidateQueries({ queryKey: ['my-appointments'] });
    },
    onError: () => toast.error('Horário indisponível. Tente outro.'),
  });

  const reviewMutation = useMutation({
    mutationFn: () => reviewsApi.create(reviewModal!.id, reviewData),
    onSuccess: () => { toast.success('Avaliação enviada! Obrigado.'); setReviewModal(null); qc.invalidateQueries({ queryKey: ['my-appointments'] }); },
  });

  const statusLabel: Record<string, string> = {
    Pending: 'Pendente', Confirmed: 'Confirmado', InProgress: 'Em andamento',
    Completed: 'Concluído', Cancelled: 'Cancelado', NoShow: 'Não compareceu'
  };

  const statusColor: Record<string, string> = {
    Pending: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
    Confirmed: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
    Completed: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
    Cancelled: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
    InProgress: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
    NoShow: 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400',
  };

  const active = appointments?.filter(a => !['Completed', 'Cancelled', 'NoShow'].includes(a.status)) ?? [];
  const history = appointments?.filter(a => ['Completed', 'Cancelled', 'NoShow'].includes(a.status)) ?? [];
  const shown = tab === 'active' ? active : history;

  const handleReschedule = () => {
    if (!rescheduleModal || !newDate || !newTime) return;
    const dt = new Date(`${newDate}T${newTime}:00`).toISOString();
    rescheduleMutation.mutate({ id: rescheduleModal.id, dt });
  };

  const minDate = format(addDays(new Date(), 1), 'yyyy-MM-dd');

  return (
    <div className="min-h-screen">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
        <h1 className="text-3xl font-extrabold text-gray-900 dark:text-white mb-6">Meus Agendamentos</h1>

        {/* Tabs */}
        <div className="flex gap-1 bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-1 mb-6 w-fit">
          <button onClick={() => setTab('active')} className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${tab === 'active' ? 'bg-amber-500 text-white shadow-sm' : 'text-gray-500 dark:text-gray-400 hover:text-gray-700'}`}>
            <Calendar size={14} /> Ativos {active.length > 0 && <span className="bg-white/30 text-xs px-1.5 py-0.5 rounded-full">{active.length}</span>}
          </button>
          <button onClick={() => setTab('history')} className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${tab === 'history' ? 'bg-amber-500 text-white shadow-sm' : 'text-gray-500 dark:text-gray-400 hover:text-gray-700'}`}>
            <History size={14} /> Histórico
          </button>
        </div>

        {isLoading && <div className="space-y-4">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="bg-white dark:bg-gray-800 rounded-2xl h-28 animate-pulse" />)}</div>}

        {!isLoading && shown.length === 0 && (
          <div className="text-center py-16 text-gray-400">
            <Calendar className="w-12 h-12 mx-auto mb-4 opacity-30" />
            <p className="text-lg">{tab === 'active' ? 'Nenhum agendamento ativo' : 'Nenhum histórico ainda'}</p>
            {tab === 'active' && <p className="text-sm">Encontre um barbeiro e faça seu primeiro agendamento!</p>}
          </div>
        )}

        <div className="space-y-4">
          {shown.map(appt => (
            <div key={appt.id} className="bg-white dark:bg-gray-800 rounded-2xl p-5 border border-gray-100 dark:border-gray-700 shadow-sm">
              <div className="flex items-start justify-between gap-2 mb-3 flex-wrap">
                <div>
                  <h3 className="font-bold text-gray-900 dark:text-white">{appt.shopName}</h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400">{appt.barberName}</p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {appt.isPaid && (
                    <span className="flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-medium bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                      <CheckCircle size={11} /> Pago
                    </span>
                  )}
                  <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${statusColor[appt.status] ?? ''}`}>
                    {statusLabel[appt.status] ?? appt.status}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-4 text-sm text-gray-600 dark:text-gray-400">
                <div className="flex items-center gap-1.5">
                  <Calendar size={14} className="text-amber-500" />
                  {format(new Date(appt.scheduledAt), "dd 'de' MMM 'de' yyyy", { locale: ptBR })}
                </div>
                <div className="flex items-center gap-1.5">
                  <Clock size={14} className="text-amber-500" />
                  {format(new Date(appt.scheduledAt), 'HH:mm')} — {format(new Date(appt.endsAt), 'HH:mm')}
                </div>
                <div className="flex items-center gap-1.5">
                  <Scissors size={14} className="text-amber-500" />
                  {appt.serviceName} · <span className="font-semibold text-amber-600 dark:text-amber-400">R$ {appt.servicePrice.toFixed(2)}</span>
                </div>
              </div>
              {appt.notes && <p className="text-xs text-gray-400 mt-2 italic">"{appt.notes}"</p>}
              {appt.paidAt && (
                <p className="text-xs text-green-600 dark:text-green-400 mt-1">
                  Pago em {format(new Date(appt.paidAt), "dd/MM/yyyy 'às' HH:mm")}
                </p>
              )}

              {appt.status === 'Pending' && (
                <p className="text-xs text-amber-600 dark:text-amber-400 mt-2">Aguardando confirmação da barbearia — o pagamento libera depois que ela aceitar.</p>
              )}

              <div className="flex gap-2 mt-4 flex-wrap">
                {appt.status === 'Confirmed' && !appt.isPaid && (
                  <Button
                    size="sm"
                    onClick={() => navigate('/pagamento', {
                      state: {
                        barberId: appt.barberProfileId,
                        appointmentId: appt.id,
                        shopName: appt.shopName,
                        serviceName: appt.serviceName,
                        servicePrice: appt.servicePrice,
                        scheduledAt: appt.scheduledAt,
                      }
                    })}
                  >
                    <CreditCard size={14} /> Pagar
                  </Button>
                )}
                {(appt.status === 'Pending' || appt.status === 'Confirmed') && (
                  <>
                    <Button variant="secondary" size="sm" onClick={() => { setRescheduleModal(appt); setNewDate(''); setNewTime(''); }}>
                      <RefreshCw size={14} /> Reagendar
                    </Button>
                    <Button variant="danger" size="sm" onClick={() => cancelMutation.mutate(appt.id)} loading={cancelMutation.isPending}>
                      <X size={14} /> Cancelar
                    </Button>
                  </>
                )}
                {appt.status === 'Completed' && !appt.hasReview && (
                  <Button size="sm" onClick={() => { setReviewData({ rating: 5, comment: '' }); setReviewModal(appt); }}>
                    <Star size={14} /> Avaliar
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Modal Reagendamento */}
      {rescheduleModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-3xl p-6 max-w-sm w-full shadow-2xl">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-1">Reagendar</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-5">{rescheduleModal.shopName} — {rescheduleModal.serviceName}</p>
            <div className="space-y-3 mb-5">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Nova data</label>
                <input type="date" min={minDate} value={newDate} onChange={e => setNewDate(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm" />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Novo horário</label>
                <input type="time" value={newTime} onChange={e => setNewTime(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm" />
              </div>
            </div>
            <div className="flex gap-3">
              <Button variant="secondary" onClick={() => setRescheduleModal(null)} className="flex-1">Cancelar</Button>
              <Button onClick={handleReschedule} loading={rescheduleMutation.isPending} disabled={!newDate || !newTime} className="flex-1">
                Confirmar
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Avaliação */}
      {reviewModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-3xl p-6 max-w-sm w-full shadow-2xl">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-1">Avaliar atendimento</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-5">{reviewModal.shopName} — {reviewModal.serviceName}</p>
            <div className="flex justify-center mb-4">
              <StarRating rating={reviewData.rating} size={36} interactive onChange={r => setReviewData(d => ({ ...d, rating: r }))} />
            </div>
            <textarea
              value={reviewData.comment}
              onChange={e => setReviewData(d => ({ ...d, comment: e.target.value }))}
              placeholder="Deixe um comentário (opcional)..."
              rows={3}
              className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none text-sm mb-4"
            />
            <div className="flex gap-3">
              <Button variant="secondary" onClick={() => setReviewModal(null)} className="flex-1">Cancelar</Button>
              <Button onClick={() => reviewMutation.mutate()} loading={reviewMutation.isPending} className="flex-1">Enviar</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
