import { useCallback, useEffect, useState } from 'react';

export interface UserLocation {
  lat: number;
  lng: number;
  label: string;
}

const STORAGE_KEY = 'flow_user_location';

async function reverseGeocode(lat: number, lng: number): Promise<string> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=16&addressdetails=1`,
      { headers: { 'Accept-Language': 'pt-BR' } }
    );
    const data = await res.json();
    const addr = data.address ?? {};
    const street = addr.road || addr.pedestrian || addr.suburb || '';
    const neighborhood = addr.suburb || addr.neighbourhood || addr.city_district || '';
    const parts = [street, neighborhood].filter(Boolean);
    return parts.length ? parts.join(' - ') : (data.display_name ?? 'Localização atual');
  } catch {
    return 'Localização atual';
  }
}

export function useUserLocation() {
  const [location, setLocation] = useState<UserLocation | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (location) localStorage.setItem(STORAGE_KEY, JSON.stringify(location));
    else localStorage.removeItem(STORAGE_KEY);
  }, [location]);

  const requestLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setError('Seu navegador não suporta geolocalização.');
      return;
    }
    setLoading(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      async pos => {
        const { latitude, longitude } = pos.coords;
        const label = await reverseGeocode(latitude, longitude);
        setLocation({ lat: latitude, lng: longitude, label });
        setLoading(false);
      },
      () => {
        setError('Não foi possível obter sua localização. Verifique as permissões do navegador.');
        setLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, []);

  const clearLocation = useCallback(() => setLocation(null), []);

  return { location, loading, error, requestLocation, clearLocation };
}
