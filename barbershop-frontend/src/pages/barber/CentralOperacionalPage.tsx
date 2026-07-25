'use client';

import { useState } from 'react';
import {
    getOperationalSummary,
    getLiveOperations,
    getWaitingQueue,
    getDailyAgenda,
    getProfessionals,
    getAlerts,
    mockDaySummary,
    mockLiveOperations,
    mockWaitingQueue,
    mockDailyAgenda,
    mockProfessionals,
    mockAlerts,
} from '../../operational/operational-mock';
import { OperationalDaySummary, OperationalAttendance, OperationalQueueItem, OperationalAppointment, OperationalProfessional, OperationalAlert } from '@/types/operational-domain';

import { useOperationalState } from '@/hooks/useOperationalState';
import { useOperationalJourney } from '@/hooks/useOperationalJourney';
import { ClassicControlMode } from '@/components/controle/adaptive/ClassicControlMode';
import { OperationalModeShell } from '@/components/controle/adaptive/OperationalModeShell';
import { OperationalModeSwitcher } from '@/components/controle/adaptive/OperationalModeSwitcher';
import { ActiveOperationBadge } from '@/components/controle/lifecycle/ActiveOperationBadge';
import { EndOperationModal } from '@/components/controle/lifecycle/EndOperationModal';
import { OperationLifecycleOverlay } from '@/components/controle/lifecycle/OperationLifecycleOverlay';
import { CashMovementModal } from '@/components/controle/lifecycle/CashMovementModal';
import type { OperationalCashMovementType } from '@/types/operationalJourney';

export function CentralOperacionalPage() {
    const { experience, changeExperience } = useOperationalState();
    const {
        status: operationStatus,
        journey,
        endedJourney,
        summary: journeySummary,
        isLoading: isJourneyLoading,
        isRefreshing: isJourneyRefreshing,
        error: journeyError,
        isOpening,
        isClosing,
        refresh: refreshJourney,
        openJourney,
        closeJourney,
        createCashMovement,
        isCreatingCashMovement,
        acknowledgeEnded,
    } = useOperationalJourney();

    const [showEndModal, setShowEndModal] = useState(false);
    const [cashMovementType, setCashMovementType] = useState<OperationalCashMovementType | null>(null);
    const [summary, setSummary] = useState<OperationalDaySummary>(mockDaySummary);
    const [operations, setOperations] = useState<OperationalAttendance[]>(mockLiveOperations);
    const [queue, setQueue] = useState<OperationalQueueItem[]>(mockWaitingQueue);
    const [agenda, setAgenda] = useState<OperationalAppointment[]>(mockDailyAgenda);
    const [professionals, setProfessionals] = useState<OperationalProfessional[]>(mockProfessionals);
    const [alerts, setAlerts] = useState<OperationalAlert[]>(mockAlerts);
    const [isRefreshing, setIsRefreshing] = useState(false);

    const loadData = async () => {
        setIsRefreshing(true);
        // Simulating network delay
        await new Promise(resolve => setTimeout(resolve, 800));

        const sum = await getOperationalSummary();
        const ops = await getLiveOperations();
        const qu = await getWaitingQueue();
        const ag = await getDailyAgenda();
        const profs = await getProfessionals();
        const alts = await getAlerts();

        setSummary(sum);
        setOperations(ops);
        setQueue(qu);
        setAgenda(ag);
        setProfessionals(profs);
        setAlerts(alts);

        setIsRefreshing(false);
    };

    if (isJourneyLoading) {
        return (
            <div className="min-h-screen bg-[#050505] flex items-center justify-center">
                <div className="w-8 h-8 rounded-full border-2 border-cyan-500 border-t-transparent animate-spin" />
            </div>
        );
    }

    if (journeyError && !journey) {
        return (
            <div className="min-h-screen bg-[#050505] flex flex-col gap-4 items-center justify-center px-6 text-center">
                <p className="text-red-300 text-sm">{journeyError.message}</p>
                <button onClick={() => void refreshJourney({ initial: true })} className="rounded-full bg-cyan-400 px-5 py-3 text-sm font-black text-cyan-950">TENTAR NOVAMENTE</button>
            </div>
        );
    }

    return (
        <>
            {experience === 'CLASSIC' ? (
                <ClassicControlMode
                    summary={summary}
                    operations={operations}
                    queue={queue}
                    agenda={agenda}
                    professionals={professionals}
                    alerts={alerts}
                    onRefresh={() => { void refreshJourney(); void loadData(); }}
                    isRefreshing={isRefreshing || isJourneyRefreshing}
                />
            ) : (
                <OperationalModeShell
                    operations={operations}
                    queue={queue}
                    agenda={agenda}
                    professionals={professionals}
                    summary={summary}
                />
            )}
                <OperationalModeSwitcher
                experience={experience}
                onChange={changeExperience}
            />

            {operationStatus === 'ACTIVE' && (
                <div className="fixed bottom-6 left-6 z-50">
                    <ActiveOperationBadge
                        startTime={new Date(journey!.openedAt).getTime()}
                        onEndRequest={() => setShowEndModal(true)}
                        onAddEntry={() => setCashMovementType('ENTRY')}
                        onAddWithdrawal={() => setCashMovementType('WITHDRAWAL')}
                    />
                </div>
            )}

            <EndOperationModal
                isOpen={showEndModal}
                onClose={() => setShowEndModal(false)}
                summary={journeySummary}
                isSubmitting={isClosing}
                errorMessage={journeyError?.message}
                onConfirmEnd={async ({ countedCashAmount, closingJustification }) => {
                    try {
                        await closeJourney({ countedCashAmount, closingJustification });
                        setShowEndModal(false);
                    } catch {
                        // The hook retains the structured API error for the modal.
                    }
                }}
            />

            <CashMovementModal
                type={operationStatus === 'ACTIVE' ? cashMovementType : null}
                isSubmitting={isCreatingCashMovement}
                errorMessage={journeyError?.message}
                onClose={() => setCashMovementType(null)}
                onConfirm={async (input) => {
                    try {
                        await createCashMovement(input);
                        setCashMovementType(null);
                    } catch {
                        // The hook preserves the structured API error for the modal.
                    }
                }}
            />

            {(operationStatus === 'CLOSED' || operationStatus === 'ENDED') && (
                <OperationLifecycleOverlay
                    status={operationStatus}
                    isSubmitting={isOpening}
                    errorMessage={journeyError?.message}
                    endedJourney={endedJourney}
                    onAcknowledgeEnded={acknowledgeEnded}
                    onStart={async (openingCashAmount, openingNotes) => {
                        try {
                            await openJourney({ openingCashAmount, openingNotes: openingNotes || undefined });
                        } catch {
                            // The hook retains the structured API error for the overlay.
                        }
                    }}
                />
            )}
        </>
    );
}
