'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
    operationalJourneyService,
    toOperationalJourneyApiError,
    type OperationalJourneyApiError,
} from '../operational/operationalJourneyService';
import type {
    CloseOperationalJourneyInput,
    ClosedOperationalJourney,
    CreateOperationalCashMovementInput,
    OpenOperationalJourneyInput,
    OperationalCashMovement,
    OperationalJourney,
    OperationalJourneySummary,
    OperationalJourneyUiStatus,
} from '@/types/operationalJourney';

const POLLING_INTERVAL_MS = 30_000;

export function useOperationalJourney() {
    const [journey, setJourney] = useState<OperationalJourney | null>(null);
    const [endedJourney, setEndedJourney] = useState<ClosedOperationalJourney | null>(null);
    const [summary, setSummary] = useState<OperationalJourneySummary | null>(null);
    const [cashMovements, setCashMovements] = useState<OperationalCashMovement[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [error, setError] = useState<OperationalJourneyApiError | null>(null);
    const [isOpening, setIsOpening] = useState(false);
    const [isClosing, setIsClosing] = useState(false);
    const [isCreatingCashMovement, setIsCreatingCashMovement] = useState(false);
    const refreshingRef = useRef(false);

    const status: OperationalJourneyUiStatus = journey ? 'ACTIVE' : endedJourney ? 'ENDED' : 'CLOSED';

    const refresh = useCallback(async (options?: { initial?: boolean }) => {
        if (refreshingRef.current) return;
        refreshingRef.current = true;
        if (options?.initial) setIsLoading(true);
        else setIsRefreshing(true);
        setError(null);

        try {
            const current = await operationalJourneyService.getCurrent();
            if (!current) {
                setJourney(null);
                setSummary(null);
                setCashMovements([]);
                return;
            }

            // Marca a jornada como aberta assim que o GET current confirma isso —
            // summary/cash-movements são só complemento (e são restritos a
            // Barber/Receptionist no backend). Se o Professional não tem acesso a
            // eles, isso não pode derrubar o status "aberta" que ele precisa ver
            // pra poder atender.
            setJourney(current);
            setEndedJourney(null);

            try {
                const [nextSummary, nextCashMovements] = await Promise.all([
                    operationalJourneyService.getSummary(),
                    operationalJourneyService.getCashMovements(),
                ]);
                setSummary(nextSummary);
                setCashMovements(nextCashMovements);
            } catch {
                setSummary(null);
                setCashMovements([]);
            }
        } catch (requestError) {
            setError(toOperationalJourneyApiError(requestError));
        } finally {
            refreshingRef.current = false;
            setIsLoading(false);
            setIsRefreshing(false);
        }
    }, []);

    useEffect(() => {
        void refresh({ initial: true });
    }, [refresh]);

    useEffect(() => {
        if (!journey) return;
        const interval = window.setInterval(() => void refresh(), POLLING_INTERVAL_MS);
        return () => window.clearInterval(interval);
    }, [journey, refresh]);

    const openJourney = useCallback(async (input: OpenOperationalJourneyInput) => {
        if (isOpening) return;
        setIsOpening(true);
        setError(null);
        try {
            const opened = await operationalJourneyService.open(input);
            setJourney(opened);
            setEndedJourney(null);
            await refresh();
            return opened;
        } catch (requestError) {
            const apiError = toOperationalJourneyApiError(requestError);
            setError(apiError);
            throw apiError;
        } finally {
            setIsOpening(false);
        }
    }, [isOpening, refresh]);

    const createCashMovement = useCallback(async (input: CreateOperationalCashMovementInput) => {
        if (isCreatingCashMovement) return;
        setIsCreatingCashMovement(true);
        setError(null);
        try {
            const movement = await operationalJourneyService.createCashMovement(input);
            await refresh();
            return movement;
        } catch (requestError) {
            const apiError = toOperationalJourneyApiError(requestError);
            setError(apiError);
            throw apiError;
        } finally {
            setIsCreatingCashMovement(false);
        }
    }, [isCreatingCashMovement, refresh]);

    const closeJourney = useCallback(async (input: CloseOperationalJourneyInput) => {
        if (isClosing) return;
        setIsClosing(true);
        setError(null);
        try {
            const closed = await operationalJourneyService.close(input);
            setJourney(null);
            setSummary(null);
            setCashMovements([]);
            setEndedJourney(closed);
            return closed;
        } catch (requestError) {
            const apiError = toOperationalJourneyApiError(requestError);
            setError(apiError);
            throw apiError;
        } finally {
            setIsClosing(false);
        }
    }, [isClosing]);

    const acknowledgeEnded = useCallback(() => setEndedJourney(null), []);

    return {
        status,
        journey,
        endedJourney,
        summary,
        cashMovements,
        isLoading,
        isRefreshing,
        error,
        isOpening,
        isClosing,
        isCreatingCashMovement,
        refresh,
        retry: () => refresh({ initial: true }),
        openJourney,
        closeJourney,
        createCashMovement,
        acknowledgeEnded,
    };
}