import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { api } from '../api/client';
import { Link } from 'react-router-dom';
import { Star, Trophy, MapPin, Scissors } from 'lucide-react';

const MEDAL = ['🥇', '🥈', '🥉'];
const EASE = [0.22, 1, 0.36, 1] as [number, number, number, number];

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
    <div className="min-h-screen" style={{ background: 'rgba(12,11,9,0.75)' }}>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE }}
          className="text-center mb-8"
        >
          <div
            className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4"
            style={{ background: 'var(--gold-soft)', border: '1px solid var(--gold-line)' }}
          >
            <Trophy className="w-8 h-8" style={{ color: 'var(--gold)' }} />
          </div>
          <h1 className="serif text-3xl font-bold" style={{ color: 'var(--text)', fontFamily: 'var(--font-display)', textShadow: '0 2px 12px rgba(0,0,0,0.8)' }}>
            Ranking de Profissionais
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)', textShadow: '0 1px 8px rgba(0,0,0,0.8)' }}>
            Os mais bem avaliados da plataforma
          </p>
        </motion.div>

        {/* Stats */}
        {stats && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, duration: 0.5, ease: EASE }}
            className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8"
          >
            {[
              { label: 'Profissionais', value: stats.totalBarbers },
              { label: 'Clientes', value: stats.totalClients },
              { label: 'Agendamentos', value: stats.totalAppointments },
              { label: 'Avaliação média', value: Number(stats.avgRating).toFixed(1) + ' ★' },
            ].map((s, i) => (
              <motion.div
                key={s.label}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.15 + i * 0.05, duration: 0.4, ease: EASE }}
                className="rounded-2xl p-4 text-center"
                style={{ background: 'var(--bg2)', border: '1px solid var(--gold-line)' }}
              >
                <p className="text-2xl font-bold" style={{ color: 'var(--gold)' }}>{s.value}</p>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-faint)' }}>{s.label}</p>
              </motion.div>
            ))}
          </motion.div>
        )}

        {/* Lista de ranking */}
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-20 rounded-2xl animate-pulse" style={{ background: 'var(--bg2)' }} />
            ))}
          </div>
        ) : ranking.length === 0 ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="text-center py-16"
          >
            <Trophy className="w-12 h-12 mx-auto mb-4 opacity-30" style={{ color: 'var(--text-faint)' }} />
            <p className="font-semibold" style={{ color: 'var(--text-muted)' }}>Ainda sem avaliações suficientes</p>
            <p className="text-sm mt-1" style={{ color: 'var(--text-faint)' }}>Os profissionais precisam receber avaliações para entrar no ranking</p>
          </motion.div>
        ) : (
          <div className="space-y-3">
            {ranking.map((barber: any, i: number) => (
              <motion.div
                key={barber.id}
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.2 + i * 0.06, duration: 0.4, ease: EASE }}
              >
                <Link to={`/b/${barber.id}`}>
                  <div
                    className="flex items-center gap-4 p-4 rounded-2xl transition-all hover:-translate-y-0.5"
                    style={{
                      background: 'var(--bg2)',
                      border: barber.position === 1 ? '1px solid var(--gold)' :
                              barber.position <= 3 ? '1px solid var(--gold-line)' : '1px solid var(--line)',
                      boxShadow: barber.position === 1 ? '0 0 20px rgba(77,158,255,0.15)' : undefined,
                    }}
                    onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--gold)'; }}
                    onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = barber.position === 1 ? 'var(--gold)' : barber.position <= 3 ? 'rgba(77,158,255,0.22)' : 'rgba(77,158,255,0.18)'; }}
                  >
                    {/* Posição */}
                    <div className="w-12 text-center flex-shrink-0">
                      {barber.position <= 3 ? (
                        <span className="text-2xl">{MEDAL[barber.position - 1]}</span>
                      ) : (
                        <span className="text-lg font-bold" style={{ color: 'var(--text-faint)' }}>#{barber.position}</span>
                      )}
                    </div>

                    {/* Foto */}
                    {barber.profilePhotoUrl ? (
                      <img src={barber.profilePhotoUrl} alt="" className="w-12 h-12 rounded-xl object-cover flex-shrink-0"
                        style={{ border: '1.5px solid var(--gold-line)' }} />
                    ) : (
                      <div
                        className="w-12 h-12 rounded-xl flex items-center justify-center font-bold text-lg flex-shrink-0 serif"
                        style={{ background: 'var(--gold-deep)', color: 'var(--gold-bright)', fontFamily: 'var(--font-display)', fontStyle: 'italic', border: '1.5px solid var(--gold-line)' }}
                      >
                        {barber.barberName[0]}
                      </div>
                    )}

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-semibold truncate" style={{ color: 'var(--text)' }}>{barber.shopName}</p>
                        {barber.isVerified && (
                          <span className="text-xs px-1.5 py-0.5 rounded-full font-medium"
                            style={{ background: 'var(--gold-soft)', color: 'var(--gold)', border: '1px solid var(--gold-line)' }}>
                            ✓ Verificado
                          </span>
                        )}
                      </div>
                      <p className="text-sm" style={{ color: 'var(--text-faint)' }}>{barber.barberName}</p>
                      {barber.city && (
                        <div className="flex items-center gap-1 text-xs mt-0.5" style={{ color: 'var(--text-faint)' }}>
                          <MapPin size={10} />
                          <span>{[barber.neighborhood, barber.city].filter(Boolean).join(', ')}</span>
                        </div>
                      )}
                    </div>

                    {/* Avaliação */}
                    <div className="text-right flex-shrink-0">
                      <div className="flex items-center gap-1 justify-end">
                        <Star className="w-4 h-4" fill="var(--gold)" style={{ color: 'var(--gold)' }} />
                        <span className="font-bold text-lg" style={{ color: 'var(--text)' }}>
                          {Number(barber.averageRating).toFixed(1)}
                        </span>
                      </div>
                      <p className="text-xs" style={{ color: 'var(--text-faint)' }}>{barber.totalReviews} avaliações</p>
                      {barber.minPrice && (
                        <p className="text-xs font-medium mt-0.5" style={{ color: 'var(--gold)' }}>
                          A partir de R$ {Number(barber.minPrice).toFixed(0)}
                        </p>
                      )}
                    </div>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
