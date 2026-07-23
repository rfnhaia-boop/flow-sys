import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { MapPin, Star, Scissors } from 'lucide-react';
import type { BarberSummary } from '../../types';

interface Props {
  barber: BarberSummary & { acceptedCoupons?: (number | string)[] };
  index?: number;
  showCouponBadge?: boolean;
}

export function BarberCard({ barber, index = 0, showCouponBadge = false }: Props) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06, duration: 0.4, ease: [0.22, 1, 0.36, 1] as [number, number, number, number] }}
    >
      <Link to={`/b/${barber.id}`} className="group block">
        <div
          className="rounded-xl overflow-hidden transition-all duration-300 group-hover:-translate-y-1"
          style={{ background: 'var(--bg2)', border: '1px solid var(--line)' }}
          onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--gold-line)'; }}
          onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--line)'; }}
        >
          {/* Imagem */}
          <div className="relative h-44 overflow-hidden" style={{ background: 'var(--bg3)' }}>
            <img
              src={barber.bannerUrl || 'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&q=80&w=800'}
              alt={barber.shopName}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              style={{ filter: 'brightness(0.9) saturate(1.2)' }}
            />
            <div className="absolute inset-0" style={{ background: 'linear-gradient(to top, rgba(12,11,9,0.9) 0%, transparent 60%)' }} />

            {barber.isVerified && (
              <span
                className="absolute top-3 right-3 text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider"
                style={{ background: 'rgba(0, 213, 255, 0.1)', color: '#00D5FF', border: '1px solid rgba(0, 213, 255, 0.3)', backdropFilter: 'blur(10px)' }}
              >
                ✓ Verificado
              </span>
            )}
            
            {showCouponBadge && (
              <span
                className="absolute top-3 left-3 text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider flex items-center gap-1"
                style={{ background: 'rgba(0, 213, 255, 0.2)', color: '#00D5FF', border: '1px solid rgba(0, 213, 255, 0.5)', backdropFilter: 'blur(10px)', boxShadow: '0 4px 12px rgba(0,213,255,0.2)' }}
              >
                <Scissors size={10} /> Aceita Cupom
              </span>
            )}

            <div className="absolute bottom-3 left-3">
              {barber.profilePhotoUrl ? (
                <img
                  src={barber.profilePhotoUrl}
                  alt=""
                  className="w-12 h-12 rounded-full object-cover"
                  style={{ border: '2px solid #00D5FF' }}
                />
              ) : (
                <div
                  className="w-12 h-12 rounded-full flex items-center justify-center text-lg font-bold"
                  style={{ background: 'rgba(77, 158, 255, 0.2)', color: '#00D5FF', border: '2px solid rgba(0, 213, 255, 0.5)', backdropFilter: 'blur(10px)' }}
                >
                  {barber.barberName[0].toUpperCase()}
                </div>
              )}
            </div>
          </div>

          {/* Body */}
          <div className="p-4">
            <h3
              className="font-bold text-lg leading-tight mb-1"
              style={{ color: 'var(--text)', letterSpacing: '-0.02em' }}
            >
              {barber.shopName}
            </h3>
            <p className="text-xs mb-3 font-medium uppercase tracking-wider" style={{ color: 'var(--text-faint)' }}>
              {barber.barberName}
            </p>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1">
                <Star className="w-3.5 h-3.5" fill="#4D9EFF" style={{ color: '#4D9EFF' }} />
                <span className="text-sm font-semibold" style={{ color: 'var(--text-muted)' }}>
                  {barber.averageRating.toFixed(1)}
                </span>
                <span className="text-xs" style={{ color: 'var(--text-faint)' }}>({barber.totalReviews})</span>
              </div>
              {barber.minPrice && (
                <span className="text-sm font-bold text-white">
                  R$ {barber.minPrice.toFixed(0)}
                </span>
              )}
            </div>

            {(barber.city || barber.neighborhood || barber.distance != null) && (
              <div className="flex items-center gap-1 mt-3 pt-3 text-xs" style={{ color: 'var(--text-faint)', borderTop: '1px solid var(--line)' }}>
                <MapPin className="w-3 h-3 flex-shrink-0" style={{ color: '#4D9EFF' }} />
                <span className="truncate flex-1">{[barber.neighborhood, barber.city].filter(Boolean).join(', ')}</span>
                {barber.distance != null && (
                  <span className="font-bold shrink-0" style={{ color: 'var(--gold)' }}>{barber.distance.toFixed(1)} km</span>
                )}
              </div>
            )}

            {barber.specialties && (
              <div className="flex items-center gap-1 mt-1 text-xs" style={{ color: 'var(--text-faint)' }}>
                <Scissors className="w-3 h-3 flex-shrink-0" />
                <span className="truncate">{barber.specialties}</span>
              </div>
            )}
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
