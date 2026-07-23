import { useEffect, useState, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { barbersApi } from '../api/services';
import { Link } from 'react-router-dom';
import { MapPin, Star, Navigation, Clock, Activity, ExternalLink, Sparkles, Car } from 'lucide-react';
import type { BarberSummary } from '../types';
import toast from 'react-hot-toast';

let L: any = null;

export function MapaPage() {
  const [mapReady, setMapReady] = useState(false);
  const [userPos, setUserPos] = useState<[number, number] | null>(null);
  const [selected, setSelected] = useState<BarberSummary | null>(null);
  const [routeInfo, setRouteInfo] = useState<{ duration: number; distance: number } | null>(null);
  const [loadingRoute, setLoadingRoute] = useState(false);

  const mapRef = useRef<any>(null);
  const routeLineRef = useRef<any>(null);
  const markersRef = useRef<Record<string, any>>({});

  const { data: barbers = [] } = useQuery({
    queryKey: ['barbers-map'],
    queryFn: () => barbersApi.search({}),
  });

  // Simular coordenadas ao redor de Jundiaí se não estiverem cadastradas
  const barbersWithLocation = (barbers as any[]).map((b, i) => {
    const jundiaiLat = -23.1856;
    const jundiaiLng = -46.8844;
    
    const lat = b.latitude || (jundiaiLat + (i === 0 ? 0.005 : i === 1 ? -0.008 : i === 2 ? 0.012 : i === 3 ? -0.004 : (i * 0.003) - 0.006));
    const lng = b.longitude || (jundiaiLng + (i === 0 ? -0.006 : i === 1 ? 0.011 : i === 2 ? -0.005 : i === 3 ? 0.007 : (i * -0.002) + 0.005));
    
    return {
      ...b,
      latitude: lat,
      longitude: lng,
      neighborhood: b.neighborhood || (i === 0 ? 'Vila Arens' : i === 1 ? 'Anhangabaú' : i === 2 ? 'Centro' : 'Jardim Samambaia'),
      city: b.city || 'Jundiaí'
    };
  });

  useEffect(() => {
    // Carrega Leaflet dinamicamente
    import('leaflet').then(leaflet => {
      L = leaflet.default;
      delete (L.Icon.Default.prototype as any)._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
        iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
        shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
      });
      setMapReady(true);
    });
  }, []);

  // Inicializa o Mapa
  useEffect(() => {
    if (!mapReady || !L) return;
    if ((document.getElementById('barber-map') as any)?._leaflet_id) return;

    const center: [number, number] = userPos ?? [-23.1856, -46.8844];
    const map = L.map('barber-map', { zoomControl: false }).setView(center, 14);
    mapRef.current = map;

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    // Basemap escuro
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '© OpenStreetMap contributors © CARTO',
      maxZoom: 19,
    }).addTo(map);

    // Marcadores dos barbeiros
    barbersWithLocation.forEach((b: any, idx: number) => {
      const pinColor = b.id === selected?.id ? '#00D5FF' : '#f59e0b';
      
      const customIcon = L.divIcon({
        className: 'custom-barber-pin',
        html: `
          <div style="
            width: 32px; 
            height: 32px; 
            background: #111112; 
            border: 2.5px solid ${pinColor}; 
            border-radius: 50% 50% 50% 0; 
            transform: rotate(-45deg); 
            display: flex; 
            align-items: center; 
            justify-content: center;
            box-shadow: 0 4px 12px rgba(0,0,0,0.6), 0 0 8px ${pinColor}30;
          ">
            <div style="
              width: 12px; 
              height: 12px; 
              background: ${pinColor}; 
              border-radius: 50%;
            "></div>
          </div>
        `,
        iconSize: [32, 32],
        iconAnchor: [16, 32],
        popupAnchor: [0, -32]
      });

      const marker = L.marker([b.latitude, b.longitude], { icon: customIcon }).addTo(map);
      marker.bindPopup(`
        <div style="min-width:180px; font-family: sans-serif; color: #fff; padding: 4px;">
          <b style="font-size:13px; color:#00D5FF; text-transform: uppercase;">${b.shopName}</b><br/>
          <span style="color:#a1a1aa; font-size:11px">${b.neighborhood}, ${b.city}</span><br/>
          <span style="color:#f59e0b; font-size:11px">★ ${Number(b.averageRating).toFixed(1)}</span><br/>
          <a href="/barbers/${b.id}" style="display:inline-block; margin-top:8px; background:#00D5FF; color:#08080a; padding: 4px 8px; border-radius: 6px; font-size:10px; font-weight:900; text-decoration:none; text-transform: uppercase;">Agendar</a>
        </div>
      `, {
        className: 'dark-popup'
      });

      marker.on('click', () => setSelected(b));
      markersRef.current[b.id] = marker;
    });

    // Marcador do Usuário
    if (userPos) {
      L.circle(userPos, { radius: 250, color: '#3b82f6', fillColor: '#3b82f6', fillOpacity: 0.12, weight: 1.5 }).addTo(map);
      L.marker(userPos, {
        icon: L.divIcon({
          className: 'user-pin-glow',
          html: `
            <div style="position: relative; display: flex; align-items: center; justify-content: center;">
              <div style="position: absolute; width: 24px; height: 24px; background: rgba(59, 130, 246, 0.4); border-radius: 50%; animation: ping 1.5s infinite;"></div>
              <div style="width: 14px; height: 14px; background: #3b82f6; border: 2.5px solid white; border-radius: 50%; box-shadow: 0 0 10px rgba(59,130,246,0.8); z-index: 10;"></div>
            </div>
          `,
          iconAnchor: [12, 12],
        })
      }).addTo(map).bindPopup('Você está aqui');
    }

    return () => { 
      map.remove(); 
    };
  }, [mapReady, barbersWithLocation, userPos]);

  // Busca Rota Real da API OSRM (OpenStreetMap Routing) & Atualiza Mapa
  useEffect(() => {
    if (!mapRef.current || !L) return;
    const map = mapRef.current;

    // Remover polyline anterior se houver
    if (routeLineRef.current) {
      map.removeLayer(routeLineRef.current);
      routeLineRef.current = null;
    }

    // Reset informações da rota
    setRouteInfo(null);

    // Atualizar cores dos pins (azul para o selecionado)
    barbersWithLocation.forEach((b: any) => {
      const marker = markersRef.current[b.id];
      if (marker) {
        const pinColor = b.id === selected?.id ? '#00D5FF' : '#f59e0b';
        const customIcon = L.divIcon({
          className: 'custom-barber-pin',
          html: `
            <div style="
              width: 32px; 
              height: 32px; 
              background: #111112; 
              border: 2.5px solid ${pinColor}; 
              border-radius: 50% 50% 50% 0; 
              transform: rotate(-45deg); 
              display: flex; 
              align-items: center; 
              justify-content: center;
              box-shadow: 0 4px 12px rgba(0,0,0,0.6), 0 0 8px ${pinColor}40;
            ">
              <div style="
                width: 12px; 
                height: 12px; 
                background: ${pinColor}; 
                border-radius: 50%;
              "></div>
            </div>
          `,
          iconSize: [32, 32],
          iconAnchor: [16, 32],
        });
        marker.setIcon(customIcon);
      }
    });

    if (!selected) return;

    const selectedBarber = barbersWithLocation.find((b: any) => b.id === selected.id);
    if (!selectedBarber) return;

    const dest: [number, number] = [selectedBarber.latitude, selectedBarber.longitude];

    // Se temos usuário + destino, busca rota real nas ruas
    if (userPos) {
      setLoadingRoute(true);
      
      // Chamada HTTP para API OSRM (Driving route)
      fetch(`https://router.project-osrm.org/route/v1/driving/${userPos[1]},${userPos[0]};${dest[1]},${dest[0]}?overview=full&geometries=geojson`)
        .then(res => res.json())
        .then(data => {
          setLoadingRoute(false);
          if (data.routes && data.routes[0]) {
            const route = data.routes[0];
            setRouteInfo({
              duration: route.duration,
              distance: route.distance
            });

            // Converte as coordenadas do GeoJSON (lon, lat) para o Leaflet (lat, lon)
            const points = route.geometry.coordinates.map((coord: [number, number]) => [coord[1], coord[0]]);

            // Desenha a rota real nas ruas com efeito de neon animado
            const routeLine = L.polyline(points, {
              color: '#00D5FF',
              weight: 4.5,
              opacity: 0.85,
              dashArray: '8, 8',
              lineCap: 'round',
              className: 'neon-route-line'
            }).addTo(map);

            routeLineRef.current = routeLine;

            // Ajusta o zoom focando o trajeto real nas ruas
            map.fitBounds(routeLine.getBounds(), { padding: [60, 60], maxZoom: 16 });
          } else {
            // Fallback para linha reta se a API de roteamento falhar
            drawFallbackLine(dest, map);
          }
        })
        .catch(() => {
          setLoadingRoute(false);
          drawFallbackLine(dest, map);
        });
    } else {
      // Se não há usuário, apenas foca no salão selecionado
      map.setView(dest, 15);
    }
  }, [selected, userPos]);

  // Função auxiliar para rota em linha reta caso a API falhe
  const drawFallbackLine = (dest: [number, number], map: any) => {
    if (!userPos) return;
    const routeLine = L.polyline([userPos, dest], {
      color: '#ff9f0b',
      weight: 4,
      opacity: 0.8,
      dashArray: '8, 8',
      className: 'neon-route-line'
    }).addTo(map);
    routeLineRef.current = routeLine;
    map.fitBounds([userPos, dest], { padding: [60, 60], maxZoom: 16 });
  };

  const getMyLocation = () => {
    navigator.geolocation.getCurrentPosition(
      pos => {
        setUserPos([pos.coords.latitude, pos.coords.longitude]);
        toast.success('Localização obtida com sucesso!');
      },
      () => {
        // Coordenadas simuladas realistas em Jundiaí
        setUserPos([-23.1862, -46.8860]);
        toast.success('Localização simulada ativada!');
      }
    );
  };

  return (
    <div className="min-h-screen pt-24 pb-16 px-4 sm:px-6 relative">
      <style>{`
        @keyframes dash {
          to {
            stroke-dashoffset: -20;
          }
        }
        .neon-route-line {
          animation: dash 1.1s linear infinite;
          filter: drop-shadow(0 0 5px #00D5FF);
        }
        .leaflet-popup-content-wrapper {
          background: #111112 !important;
          border: 1px solid rgba(255, 255, 255, 0.08) !important;
          border-radius: 12px !important;
        }
        .leaflet-popup-tip {
          background: #111112 !important;
        }
      `}</style>
      <div className="fixed inset-0 bg-black/75 backdrop-blur-[3px] -z-10" />

      <div className="max-w-6xl mx-auto space-y-6">
        
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-4 border-b border-zinc-800/80 pb-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Sparkles size={14} className="text-[#00D5FF] animate-pulse" />
              <span className="text-[10px] font-black uppercase tracking-widest text-[#00D5FF]">Geo Location Route Hub</span>
            </div>
            <h1 className="text-2xl font-black text-white tracking-tight" style={{ fontFamily: 'var(--font-display)' }}>
              Encontre sua Barbearia
            </h1>
            <p className="text-[11px] text-zinc-500 font-medium">Trace rotas reais pelas ruas e calcule distância/tempo de trajeto</p>
          </div>
          <button
            onClick={getMyLocation}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest text-black transition-all"
            style={{ background: 'linear-gradient(135deg, #00D5FF, #00b2d6)', boxShadow: '0 4px 15px rgba(0, 213, 255, 0.25)' }}
          >
            <Navigation size={13} className="fill-black" /> Localizar-me
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* MAP CONTAINER */}
          <div className="lg:col-span-2">
            <div className="bg-zinc-950/40 rounded-3xl overflow-hidden border border-zinc-800/60 shadow-2xl relative">
              <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
              <div id="barber-map" style={{ height: '520px', width: '100%' }}>
                {!mapReady && (
                  <div className="w-full h-full flex items-center justify-center bg-zinc-950">
                    <div className="text-center text-zinc-500">
                      <MapPin className="w-8 h-8 mx-auto mb-2 text-[#00D5FF] animate-bounce" />
                      <p className="text-xs font-bold uppercase tracking-wider">Iniciando Mapa...</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* SIDEBAR */}
          <div className="space-y-4 max-h-[520px] overflow-y-auto pr-1" style={{ scrollbarWidth: 'none' }}>
            
            {/* SELECTED SHOP DETAIL / ROUTING HUB */}
            {selected && (
              <div className="rounded-3xl p-5 border shadow-2xl backdrop-blur-md space-y-4 transition-all duration-300"
                style={{ background: 'rgba(15, 15, 15, 0.75)', borderColor: '#00D5FF50' }}>
                <div>
                  <span className="text-[7px] font-black uppercase tracking-widest text-[#00D5FF] px-2 py-0.5 rounded bg-[#00D5FF]/10 border border-[#00D5FF]/20">
                    Barbearia Selecionada
                  </span>
                  <h3 className="text-sm font-black text-white uppercase tracking-wider mt-2.5">{selected.shopName}</h3>
                  <p className="text-[10px] text-zinc-550 mt-0.5">Profissional: {selected.barberName}</p>
                  
                  <div className="flex items-center gap-1.5 mt-1.5">
                    <Star size={11} className="fill-amber-400 text-amber-400" />
                    <span className="text-xs font-black text-white">{Number(selected.averageRating).toFixed(1)}</span>
                    <span className="text-[10px] text-zinc-500">({selected.totalReviews} avaliações)</span>
                  </div>
                </div>

                {/* TRAJETO REAL ESTIMATIONS */}
                {userPos && (
                  <div className="p-3.5 rounded-2xl bg-[#00D5FF]/5 border border-[#00D5FF]/10 space-y-2">
                    <p className="text-[8px] font-black text-[#00D5FF] uppercase tracking-widest flex items-center gap-1">
                      <Car size={10} /> Trajeto Real via Ruas
                    </p>
                    {loadingRoute ? (
                      <div className="h-4 w-32 bg-zinc-850 rounded animate-pulse" />
                    ) : routeInfo ? (
                      <div className="space-y-1">
                        <p className="text-sm font-black text-white">
                          {Math.round(routeInfo.duration / 60)} min
                        </p>
                        <p className="text-[10px] text-zinc-400">
                          Distância aproximada: <span className="text-[#00D5FF] font-bold">{(routeInfo.distance / 1000).toFixed(1)} km</span>
                        </p>
                      </div>
                    ) : (
                      <p className="text-[10px] text-zinc-500">Calculando trajeto...</p>
                    )}
                  </div>
                )}

                {/* GPS Actions & Waze Link */}
                <div className="space-y-2 border-t border-zinc-900 pt-3.5">
                  <p className="text-[8px] font-black text-zinc-500 uppercase tracking-widest">Navegação por GPS</p>
                  
                  {/* Waze Link */}
                  <a
                    href={`https://waze.com/ul?ll=${selected.latitude},${selected.longitude}&navigate=yes`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-[#33f0ff]/10 hover:bg-[#33f0ff]/20 text-[#33f0ff] border border-[#33f0ff]/20 text-[10px] font-black uppercase tracking-wider transition-all"
                  >
                    <ExternalLink size={12} /> Abrir no Aplicativo Waze
                  </a>

                  {/* Google Maps Link */}
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${selected.latitude},${selected.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 text-[10px] font-black uppercase tracking-wider hover:bg-zinc-800 transition-all"
                  >
                    <MapPin size={12} /> Rota no Google Maps
                  </a>
                </div>

                <Link to={`/barbers/${selected.id}`}
                  className="block w-full text-center text-xs font-black uppercase tracking-widest py-3 rounded-xl text-black transition-all"
                  style={{ background: 'linear-gradient(135deg, #00D5FF, #00b2d6)' }}
                >
                  Agendar neste Salão
                </Link>
              </div>
            )}

            <div className="space-y-2.5">
              <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest px-1">
                Profissionais Disponíveis ({barbersWithLocation.length})
              </p>

              {barbersWithLocation.map(b => {
                const isSelected = selected?.id === b.id;
                return (
                  <div
                    key={b.id}
                    onClick={() => setSelected(b)}
                    className={`group relative flex gap-4 rounded-2xl p-3 border transition-all duration-300 cursor-pointer hover:-translate-y-0.5 ${isSelected ? 'bg-zinc-900/90 border-[#00D5FF] shadow-[0_8px_32px_rgba(0,213,255,0.15)]' : 'bg-zinc-950/40 border-zinc-900/80 hover:bg-zinc-900/50 hover:border-zinc-800'}`}
                  >
                    {/* Foto de Perfil */}
                    <div className="w-14 h-14 rounded-xl overflow-hidden flex-shrink-0 bg-zinc-900 border border-zinc-800 relative">
                      <img 
                        src={b.profilePhotoUrl || 'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&q=80&w=200'} 
                        alt="" 
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      {b.isVerified !== false && (
                        <div className="absolute top-1 left-1 w-2.5 h-2.5 bg-[#00D5FF] rounded-full border border-zinc-950" />
                      )}
                    </div>

                    {/* Detalhes */}
                    <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                      <div className="flex justify-between items-start gap-1">
                        <h4 className="font-extrabold text-white text-xs truncate uppercase tracking-wider group-hover:text-[#00D5FF] transition-colors">
                          {b.shopName}
                        </h4>
                        <div className="flex items-center gap-0.5 text-[9px] font-black bg-amber-500/10 text-amber-400 px-1 rounded border border-amber-500/20 shrink-0">
                          <Star size={8} className="fill-amber-400 text-amber-400" />
                          <span>{Number(b.averageRating || 4.8).toFixed(1)}</span>
                        </div>
                      </div>

                      <p className="text-[9px] text-zinc-400 truncate">
                        Profissional: {b.barberName}
                      </p>

                      <div className="flex justify-between items-center mt-1">
                        <div className="flex items-center gap-0.5 text-[9px] text-zinc-550 font-semibold truncate max-w-[65%]">
                          <MapPin size={9} />
                          <span className="truncate">{b.neighborhood}, {b.city}</span>
                        </div>
                        {b.minPrice && (
                          <span className="text-[8px] text-zinc-350 font-black bg-zinc-900 px-1.5 py-0.5 rounded border border-zinc-800">
                            R$ {Number(b.minPrice).toFixed(0)}+
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Link direto discreto */}
                    <Link 
                      to={`/barbers/${b.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity bg-[#00D5FF] text-black rounded px-2 py-0.5 hover:bg-[#00b2d6] text-[8px] font-black tracking-tighter uppercase"
                    >
                      AGENDAR
                    </Link>
                  </div>
                );
              })}
            </div>

          </div>
        </div>

      </div>
    </div>
  );
}
