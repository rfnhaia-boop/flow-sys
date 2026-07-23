import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';

interface CursorSpotlightProps {
  accentColor?: string; // Cor dinâmica opcional (para standalone barber)
}

export function CursorSpotlight({ accentColor = '#8b5cf6' }: CursorSpotlightProps) {
  const cursorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Apenas habilitar em dispositivos com mouse (não-touch)
    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    if (isTouch) return;

    const cursor = cursorRef.current;
    if (!cursor) return;

    // Configurar o GSAP para o seguidor de mouse suave (quickTo)
    const xTo = gsap.quickTo(cursor, 'x', { duration: 0.25, ease: 'power3.out' });
    const yTo = gsap.quickTo(cursor, 'y', { duration: 0.25, ease: 'power3.out' });

    // Ajustar a posição inicial para o centro do cursor do sistema
    gsap.set(cursor, { xPercent: -50, yPercent: -50 });

    const handleMouseMove = (e: MouseEvent) => {
      xTo(e.clientX);
      yTo(e.clientY);
    };

    // Efeitos de Hover
    const handleMouseOver = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const isInteractive = 
        target.tagName === 'A' || 
        target.tagName === 'BUTTON' || 
        target.closest('a') || 
        target.closest('button') || 
        target.closest('.glass-button-wrap') ||
        target.classList.contains('cursor-pointer') ||
        target.closest('.cursor-pointer') ||
        target.closest('.interactive-card');

      if (isInteractive) {
        gsap.to(cursor, {
          scale: 2.2,
          backgroundColor: `${accentColor}20`,
          borderColor: accentColor,
          boxShadow: `0 0 35px ${accentColor}60`,
          duration: 0.35,
          ease: 'power2.out'
        });
      }
    };

    const handleMouseOut = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const isInteractive = 
        target.tagName === 'A' || 
        target.tagName === 'BUTTON' || 
        target.closest('a') || 
        target.closest('button') || 
        target.closest('.glass-button-wrap') ||
        target.classList.contains('cursor-pointer') ||
        target.closest('.cursor-pointer') ||
        target.closest('.interactive-card');

      if (isInteractive) {
        gsap.to(cursor, {
          scale: 1,
          backgroundColor: 'transparent',
          borderColor: 'rgba(255, 255, 255, 0.2)',
          boxShadow: 'none',
          duration: 0.35,
          ease: 'power2.out'
        });
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseover', handleMouseOver);
    window.addEventListener('mouseout', handleMouseOut);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseover', handleMouseOver);
      window.removeEventListener('mouseout', handleMouseOut);
    };
  }, [accentColor]);

  // Apenas renderizar no desktop (não-touch)
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  if (isTouch) return null;

  return (
    <div
      ref={cursorRef}
      className="fixed top-0 left-0 w-8 h-8 rounded-full border border-white/20 pointer-events-none z-[9999] transition-opacity duration-500 mix-blend-screen"
      style={{
        transform: 'translate(-100px, -100px)',
        background: 'radial-gradient(circle, rgba(255,255,255,0.05) 0%, transparent 80%)',
      }}
    />
  );
}
