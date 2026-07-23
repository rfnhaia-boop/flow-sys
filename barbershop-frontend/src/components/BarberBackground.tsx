import { useLocation } from 'react-router-dom';

export function BarberBackground() {
  const location = useLocation();
  
  // Ocultar imagem estática de fundo na página inicial para dar destaque ao vídeo
  if (location.pathname === '/') return null;

  return (
    <div
      aria-hidden
      className="fixed inset-0 -z-10 pointer-events-none"
      style={{
        backgroundImage: 'url(/fundo-sistema.png)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        filter: 'brightness(0.82) saturate(0.9)',
      }}
    />
  );
}
