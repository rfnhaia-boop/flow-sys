'use client';

import { useState, useEffect, useCallback, useRef } from 'react';

export type ControlExperience = "CLASSIC" | "ADAPTIVE";

export type AdaptiveInterfaceState =
  | "RESTING"
  | "PRESENCE"
  | "INTERACTING"
  | "ATTENTION";

export function useOperationalState() {
    const [experience, setExperience] = useState<ControlExperience>(() => {
        if (typeof window === 'undefined') return 'CLASSIC';
        const saved = localStorage.getItem('flow_ui_experience');
        return saved === 'CLASSIC' || saved === 'ADAPTIVE' ? saved : 'CLASSIC';
    });
    const [adaptiveState, setAdaptiveState] = useState<AdaptiveInterfaceState>("RESTING");
    const [previousState, setPreviousState] = useState<AdaptiveInterfaceState | null>(null);
    const [isIdlePaused, setIsIdlePaused] = useState(false);

    const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const IDLE_TIMEOUT_MS = 3000; // Alterado temporariamente para 3 segundos para facilitar seu teste

    const changeExperience = useCallback((mode: ControlExperience) => {
        setExperience(mode);
        localStorage.setItem('flow_ui_experience', mode);
    }, []);

    const resetIdleTimer = useCallback(() => {
        if (idleTimer.current) {
            clearTimeout(idleTimer.current);
        }

        idleTimer.current = setTimeout(() => {
            setAdaptiveState((current) => {
                if (current === 'PRESENCE') {
                    return 'RESTING';
                }
                return current;
            });
        }, IDLE_TIMEOUT_MS);
    }, []);

    useEffect(() => {
        // Se pausou (ex: mouse em cima da command bar), limpa o timer e não faz nada
        if (isIdlePaused) {
            if (idleTimer.current) clearTimeout(idleTimer.current);
        } else {
            // Se despausou, reinicia a contagem
            resetIdleTimer();
        }

        return () => {
            if (idleTimer.current) clearTimeout(idleTimer.current);
        };
    }, [isIdlePaused, resetIdleTimer]);

    const triggerPresence = useCallback(() => {
        setAdaptiveState((prev) => {
            if (prev === 'RESTING') return 'PRESENCE';
            return prev;
        });
        if (!isIdlePaused) {
            resetIdleTimer();
        }
    }, [isIdlePaused, resetIdleTimer]);

    const lockInteracting = useCallback((isInteracting: boolean) => {
        setAdaptiveState((prev) => {
            // Se tentar destravar e estivermos em attention, não mudamos o estado atual, pois ATTENTION é soberano.
            if (prev === 'ATTENTION') return prev;
            return isInteracting ? 'INTERACTING' : 'PRESENCE';
        });
    }, []);

    const triggerAttention = useCallback(() => {
        setAdaptiveState((prev) => {
            if (prev !== 'ATTENTION') {
                setPreviousState(prev);
                return 'ATTENTION';
            }
            return prev;
        });
    }, []);

    const resolveAttention = useCallback(() => {
        setAdaptiveState((prev) => {
            if (prev === 'ATTENTION') {
                return previousState || 'PRESENCE';
            }
            return prev;
        });
        setPreviousState(null);
        resetIdleTimer();
    }, [previousState, resetIdleTimer]);

    return {
        experience,
        changeExperience,
        adaptiveState,
        triggerPresence,
        lockInteracting,
        triggerAttention,
        resolveAttention,
        isIdlePaused,
        setIsIdlePaused,
    };
}
