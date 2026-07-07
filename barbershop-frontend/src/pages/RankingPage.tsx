import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import { Link } from 'react-router-dom';
import { Star, Trophy, MapPin, Scissors } from 'lucide-react';
import { StarRating } from '../components/ui/StarRating';

const MEDAL = ['🥇', '🥈', '🥉'];

export function RankingPage() {
  const { data: ranking = [], isLoading } = useQuery({
    queryKey: ['ranking'],
    queryFn: () => api.get('/ranking').then(r => r.data),
  });

  const { data: stats } = useQuery({
    queryKey: ['ranking-stats'],
    queryFn: () => api.get('/ranking/stats').then(r => r.data),
  });

  return (
    <div className="min-h-screen">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">

        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-amber-100 dark:bg-amber-900/30 rounded-2xl mb-4">
            <Trophy className="w-8 h-8 text-amber-500" />
          </div>
          <h1 className="text-3xl font-extrabold text-gray-900 dark:text-white">Ranking de Barbeiros</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">Os mais bem avaliados da plataforma</p>
        </div>

        {/* Stats gerais */}
        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
            {[
              { label: 'Barbeiros', value: stats.totalBarbers },
              { label: 'Clientes', value: stats.totalClients },
              { label: 'Agendamentos', value: stats.totalAppointments },
              { label: 'Avaliação média', value: Number(stats.avgRating).toFixed(1) + ' ★' },
            ].map(s => (
              <div key={s.label} className="bg-white/80 dark:bg-gray-800/80 backdrop-blur rounded-2xl p-4 text-center border border-gray-100 dark:border-gray-700 shadow-sm">
                <p className="text-2xl font-extrabold text-amber-600 dark:text-amber-400">{s.value}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{s.label}</p>
              </div>
            ))}
          </div>
        )}

        {/* Lista de ranking */}
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-20 bg-white/60 dark:bg-gray-800/60 rounded-2xl animate-pulse" />
            ))}
          </div>
        ) : ranking.length === 0 ? (
          <div className="text-center py-16 text-gray-400">
            <Trophy className="w-12 h-12 mx-auto mb-4 opacity-30" />
            <p className="font-medium">Ainda sem avaliações suficientes</p>
            <p className="text-sm">Os barbeiros precisam receber avaliações para entrar no ranking</p>
          </div>
        ) : (
          <div className="space-y-3">
            {ranking.map((barber: any) => (
              <Link key={barber.id} to={`/barbers/${barber.id}`}>
                <div className={`flex items-center gap-4 p-4 bg-white/80 dark:bg-gray-800/80 backdrop-blur rounded-2xl border shadow-sm hover:shadow-md transition-all hover:-translate-y-0.5 ${
                  barber.position === 1 ? 'border-amber-300 dark:border-amber-600 ring-1 ring-amber-300 dark:ring-amber-600' :
                  barber.position === 2 ? 'border-gray-300 dark:border-gray-500' :
                  barber.position === 3 ? 'border-orange-200 dark:border-orange-800' :
                  'border-gray-100 dark:border-gray-700'
                }`}>

                  {/* Posição */}
                  <div className="w-12 text-center flex-shrink-0">
                    {barber.position <= 3 ? (
                      <span className="text-2xl">{MEDAL[barber.position - 1]}</span>
                    ) : (
                      <span className="text-lg font-extrabold text-gray-400">#{barber.position}</span>
                    )}
                  </div>

                  {/* Foto */}
                  {barber.profilePhotoUrl ? (
                    <img src={barber.profilePhotoUrl} alt="" className="w-12 h-12 rounded-xl object-cover flex-shrink-0" />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-amber-400 flex items-center justify-center text-white font-bold text-lg flex-shrink-0">
                      {barber.barberName[0]}
                    </div>
                  )}

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-bold text-gray-900 dark:text-white truncate">{barber.shopName}</p>
                      {barber.isVerified && <span className="text-xs bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 px-1.5 py-0.5 rounded-full">✓ Verificado</span>}
                    </div>
                    <p className="text-sm text-gray-500 dark:text-gray-400">{barber.barberName}</p>
                    {barber.city && (
                      <div className="flex items-center gap-1 text-xs text-gray-400 mt-0.5">
                        <MapPin size={10} />
                        <span>{[barber.neighborhood, barber.city].filter(Boolean).join(', ')}</span>
                      </div>
                    )}
                  </div>

                  {/* Avaliação */}
                  <div className="text-right flex-shrink-0">
                    <div className="flex items-center gap-1 justify-end">
                      <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                      <span className="font-extrabold text-gray-900 dark:text-white text-lg">{Number(barber.averageRating).toFixed(1)}</span>
                    </div>
                    <p className="text-xs text-gray-400">{barber.totalReviews} avaliações</p>
                    {barber.minPrice && (
                      <p className="text-xs text-amber-600 dark:text-amber-400 font-medium mt-0.5">
                        A partir de R$ {Number(barber.minPrice).toFixed(0)}
                      </p>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
