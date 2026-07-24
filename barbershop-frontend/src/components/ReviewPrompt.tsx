import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Star } from 'lucide-react';
import toast from 'react-hot-toast';
import { appointmentsApi, reviewsApi } from '../api/services';
import { useAuth } from '../contexts/AuthContext';
import type { Appointment } from '../types';

interface ReviewPromptProps {
  barberProfileId: string;
  googleQuery: string;
  accent?: string;
  className?: string;
}

export function ReviewPrompt({ barberProfileId, googleQuery, accent = '#c9a35a', className = '' }: ReviewPromptProps) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [sent, setSent] = useState(false);

  const { data: myAppointments } = useQuery({
    queryKey: ['my-appointments'],
    queryFn: () => appointmentsApi.getMine(),
    enabled: !!user,
    staleTime: 30_000,
  });

  const reviewableAppointment = (myAppointments || []).find(
    (appointment: Appointment) => appointment.barberProfileId === barberProfileId && appointment.status === 'Completed' && !appointment.hasReview
  );

  const createReviewMutation = useMutation({
    mutationFn: () => reviewsApi.create(reviewableAppointment!.id, { rating, comment: comment || undefined }),
    onSuccess: () => {
      toast.success('Obrigado pela sua avaliação!');
      setSent(true);
      qc.invalidateQueries({ queryKey: ['my-appointments'] });
      qc.invalidateQueries({ queryKey: ['reviews', barberProfileId] });
      qc.invalidateQueries({ queryKey: ['barber', barberProfileId] });
    },
    onError: () => toast.error('Erro ao enviar avaliação.'),
  });

  const openGoogleReview = () => {
    window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(googleQuery)}`, '_blank');
  };

  return (
    <div className={`rounded-2xl border p-4 ${className}`} style={{ borderColor: `${accent}33`, background: `${accent}0d` }}>
      {reviewableAppointment && !sent ? (
        <>
          <p className="text-xs font-bold mb-3">Como foi seu último atendimento?</p>
          <div className="flex gap-1.5 mb-3">
            {Array.from({ length: 5 }).map((_, j) => (
              <button key={j} type="button" onClick={() => setRating(j + 1)}>
                <Star size={22} fill={j < rating ? accent : 'transparent'} style={{ color: j < rating ? accent : '#71717a' }} />
              </button>
            ))}
          </div>
          <textarea
            value={comment}
            onChange={e => setComment(e.target.value)}
            placeholder="Conte como foi (opcional)..."
            rows={2}
            className="w-full bg-black/5 dark:bg-white/[0.03] border border-zinc-300 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs outline-none resize-none mb-2"
          />
          <button
            type="button"
            onClick={() => createReviewMutation.mutate()}
            disabled={rating === 0 || createReviewMutation.isPending}
            className="w-full py-2.5 rounded-xl text-[11px] font-black uppercase tracking-widest transition-all disabled:opacity-40"
            style={{ background: accent, color: '#080808' }}
          >
            {createReviewMutation.isPending ? 'Enviando...' : 'Enviar avaliação'}
          </button>
        </>
      ) : (
        <p className="text-xs font-bold mb-3">
          {sent ? 'Valeu pela avaliação! Ajuda muito.' : 'Gostou? Deixe sua opinião pra outras pessoas verem.'}
        </p>
      )}
      <button
        type="button"
        onClick={openGoogleReview}
        className="w-full mt-2 flex items-center justify-center gap-2 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-widest border transition-colors"
        style={{ borderColor: `${accent}55`, color: accent }}
      >
        <Star size={12} /> Avaliar no Google
      </button>
    </div>
  );
}
