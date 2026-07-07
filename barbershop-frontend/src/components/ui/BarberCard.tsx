import { Link } from 'react-router-dom';
import { MapPin, Star, Clock, Scissors } from 'lucide-react';
import type { BarberSummary } from '../../types';

interface Props {
  barber: BarberSummary;
}

export function BarberCard({ barber }: Props) {
  return (
    <Link to={`/barbers/${barber.id}`} className="group block">
      <div
        className="rounded-xl overflow-hidden transition-all duration-300 group-hover:-translate-y-1"
        style={{ background: 'var(--bg2)', border: '1px solid var(--line)' }}
        onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--gold-line)'; }}
        onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--line)'; }}
      >
        {/* Imagem */}
        <div className="relative h-44 overflow-hidden" style={{ background: 'var(--bg3)' }}>
          {barber.bannerUrl ? (
            <img
              src={barber.bannerUrl}
              alt={barber.shopName}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              style={{ filter: 'brightness(0.85) saturate(0.85)' }}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <span className="serif italic" style={{ fontSize: 52, color: 'var(--gold-deep)', fontFamily: 'var(--font-display)' }}>
                {barber.barberName[0]}
              </span>
            </div>
          )}
          <div className="absolute inset-0" style={{ background: 'linear-gradient(to top, rgba(12,11,9,0.8) 0%, transparent 60%)' }} />

          {barber.isVerified && (
            <span
              className="absolute top-3 right-3 text-xs px-2 py-0.5 rounded-full font-medium"
              style={{ background: 'var(--gold-soft)', color: 'var(--gold)', border: '1px solid var(--gold-line)' }}
            >
              ✓ Verificado
            </span>
          )}

          <div className="absolute bottom-3 left-3">
            {barber.profilePhotoUrl ? (
              <img
                src={barber.profilePhotoUrl}
                alt=""
                className="w-11 h-11 rounded-full object-cover"
                style={{ border: '1.5px solid var(--gold)' }}
              />
            ) : (
              <div
                className="w-11 h-11 rounded-full flex items-center justify-center text-lg font-bold serif"
                style={{ background: 'var(--gold-deep)', color: 'var(--gold-bright)', border: '1.5px solid var(--gold-line)', fontFamily: 'var(--font-display)', fontStyle: 'italic' }}
              >
                {barber.barberName[0]}
              </div>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="p-4">
          <h3
            className="serif font-semibold text-lg leading-tight mb-0.5"
            style={{ color: 'var(--text)', fontFamily: 'var(--font-display)' }}
          >
            {barber.shopName}
          </h3>
          <p className="text-xs mb-3 uppercase tracking-wider" style={{ color: 'var(--text-faint)' }}>
            {barber.barberName}
          </p>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1">
              <Star className="w-3.5 h-3.5" fill="var(--gold)" style={{ color: 'var(--gold)' }} />
              <span className="text-sm font-semibold" style={{ color: 'var(--text-muted)' }}>
                {barber.averageRating.toFixed(1)}
              </span>
              <span className="text-xs" style={{ color: 'var(--text-faint)' }}>({barber.totalReviews})</span>
            </div>
            {barber.minPrice && (
              <span className="text-sm font-medium" style={{ color: 'var(--gold)' }}>
                R$ {barber.minPrice.toFixed(0)}
              </span>
            )}
          </div>

          {(barber.city || barber.neighborhood) && (
            <div className="flex items-center gap-1 mt-2 text-xs" style={{ color: 'var(--text-faint)' }}>
              <MapPin className="w-3 h-3 flex-shrink-0" />
              <span className="truncate">{[barber.neighborhood, barber.city].filter(Boolean).join(', ')}</span>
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
  );
}
