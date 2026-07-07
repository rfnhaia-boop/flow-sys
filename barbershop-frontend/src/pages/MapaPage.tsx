import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { barbersApi } from '../api/services';
import { Link } from 'react-router-dom';
import { MapPin, Star, Navigation } from 'lucide-react';
import type { BarberSummary } from '../types';

// Leaflet — carregado dinamicamente para evitar SSR issues
let L: any = null;

export function MapaPage() {
  const [mapReady, setMapReady] = useState(false);
  const [userPos, setUserPos] = useState<[number, number] | null>(null);
  const [selected, setSelected] = useState<BarberSummary | null>(null);

  const { data: barbers = [] } = useQuery({
    queryKey: ['barbers-map'],
    queryFn: () => barbersApi.search({}),
  });

  // Barbeiros com localização cadastrada
  const barbersWithLocation = (barbers as any[]).filter(
    b => b.latitude && b.longitude
  );

  useEffect(() => {
    // Carrega Leaflet dinamicamente
    import('leaflet').then(leaflet => {
      L = leaflet.default;
      // Fix ícone padrão do Leaflet
      delete (L.Icon.Default.prototype as any)._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
        iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
        shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
      });
      setMapReady(true);
    });
  }, []);

  useEffect(() => {
    if (!mapReady || !L) return;
    if (document.getElementById('barber-map')?._leaflet_id) return;

    // Centro padrão — Brasil
    const center: [number, number] = userPos ?? [-15.793889, -47.882778];
    const map = L.map('barber-map').setView(center, 12);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    // Marcadores dos barbeiros
    barbersWithLocation.forEach((b: any) => {
      const marker = L.marker([b.latitude, b.longitude]).addTo(map);
      marker.bindPopup(`
        <div style="min-width:180px">
          <b style="font-size:14px">${b.shopName}</b><br/>
          <span style="color:#6b7280;font-size:12px">${b.barberName}</span><br/>
          <span style="color:#f59e0b;font-size:12px">★ ${Number(b.averageRating).toFixed(1)} (${b.totalReviews})</span><br/>
          ${b.minPrice ? `<span style="font-size:12px">A partir de R$ ${Number(b.minPrice).toFixed(0)}</span><br/>` : ''}
          <a href="/barbers/${b.id}" style="color:#f59e0b;font-size:12px;font-weight:600">Ver perfil →</a>
        </div>
      `);
      marker.on('click', () => setSelected(b));
    });

    // Localização do usuário
    if (userPos) {
      L.circle(userPos, { radius: 800, color: '#3b82f6', fillColor: '#3b82f6', fillOpacity: 0.1 }).addTo(map);
      L.marker(userPos, {
        icon: L.divIcon({
          className: '',
          html: '<div style="width:14px;height:14px;background:#3b82f6;border:3px solid white;border-radius:50%;box-shadow:0 2px 8px rgba(0,0,0,0.3)"></div>',
          iconAnchor: [7, 7],
        })
      }).addTo(map).bindPopup('Você está aqui');
    }

    return () => { map.remove(); };
  }, [mapReady, barbersWithLocation, userPos]);

  const getMyLocation = () => {
    navigator.geolocation.getCurrentPosition(
      pos => setUserPos([pos.coords.latitude, pos.coords.longitude]),
      () => alert('Não foi possível obter sua localização.')
    );
  };

  return (
    <div className="min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
          <div>
            <h1 className="text-3xl font-extrabold text-gray-900 dark:text-white">Mapa de Barbeiros</h1>
            <p className="text-gray-500 dark:text-gray-400 text-sm">
              {barbersWithLocation.length > 0
                ? `${barbersWithLocation.length} barbeiro(s) com localização cadastrada`
                : 'Os barbeiros precisam cadastrar seu endereço para aparecer no mapa'}
            </p>
          </div>
          <button
            onClick={getMyLocation}
            className="flex items-center gap-2 bg-blue-500 hover:bg-blue-600 text-white px-4 py-2.5 rounded-xl font-medium text-sm transition-colors shadow-md"
          >
            <Navigation size={16} /> Minha localização
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Mapa */}
          <div className="lg:col-span-2">
            <div className="bg-white/80 dark:bg-gray-800/80 backdrop-blur rounded-3xl overflow-hidden border border-gray-100 dark:border-gray-700 shadow-sm">
              {/* CSS do Leaflet */}
              <link
                rel="stylesheet"
                href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
              />
              <div id="barber-map" style={{ height: '520px', width: '100%' }}>
                {!mapReady && (
                  <div className="w-full h-full flex items-center justify-center bg-gray-100 dark:bg-gray-900">
                    <div className="text-center text-gray-400">
                      <MapPin className="w-10 h-10 mx-auto mb-2 opacity-40 animate-bounce" />
                      <p className="text-sm">Carregando mapa...</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-3">
            {selected && (
              <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-2xl p-4">
                <p className="text-xs font-semibold text-amber-600 dark:text-amber-400 mb-2">Selecionado no mapa</p>
                <p className="font-bold text-gray-900 dark:text-white">{selected.shopName}</p>
                <p className="text-sm text-gray-500 dark:text-gray-400">{selected.barberName}</p>
                <div className="flex items-center gap-1 mt-1">
                  <Star size={12} className="fill-amber-400 text-amber-400" />
                  <span className="text-sm font-semibold">{Number(selected.averageRating).toFixed(1)}</span>
                  <span className="text-xs text-gray-400">({selected.totalReviews})</span>
                </div>
                <Link to={`/barbers/${selected.id}`}
                  className="mt-3 block w-full text-center bg-amber-500 hover:bg-amber-600 text-white text-sm font-medium py-2 rounded-xl transition-colors">
                  Ver perfil e agendar
                </Link>
              </div>
            )}

            <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide px-1">
              Todos os barbeiros
            </p>

            {(barbers as BarberSummary[]).map(b => (
              <Link key={b.id} to={`/barbers/${b.id}`}>
                <div className="flex items-center gap-3 bg-white/80 dark:bg-gray-800/80 backdrop-blur rounded-2xl p-3 border border-gray-100 dark:border-gray-700 hover:border-amber-300 dark:hover:border-amber-700 transition-all">
                  {b.profilePhotoUrl ? (
                    <img src={b.profilePhotoUrl} alt="" className="w-10 h-10 rounded-xl object-cover flex-shrink-0" />
                  ) : (
                    <div className="w-10 h-10 rounded-xl bg-amber-400 flex items-center justify-center text-white font-bold flex-shrink-0">
                      {b.barberName[0]}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-gray-900 dark:text-white text-sm truncate">{b.shopName}</p>
                    {b.city ? (
                      <div className="flex items-center gap-1 text-xs text-gray-400">
                        <MapPin size={10} />
                        <span className="truncate">{[b.neighborhood, b.city].filter(Boolean).join(', ')}</span>
                      </div>
                    ) : (
                      <p className="text-xs text-gray-400">Endereço não cadastrado</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <Star size={11} className="fill-amber-400 text-amber-400" />
                    <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">{Number(b.averageRating).toFixed(1)}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
