'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { appointmentsApi, staffApi } from '@/api/services';
import { getErrorMessage } from '@/api/client';
import { WalkInModal } from '@/components/appointments/WalkInModal';
import { AdaptiveQueuePanel } from '@/components/controle/adaptive/panels/AdaptiveQueuePanel';
import { VendaRapidaModal } from '@/components/controle/quickactions/VendaRapidaModal';
import { BloquearHorarioModal } from '@/components/controle/quickactions/BloquearHorarioModal';
import { PausaProfissionalModal } from '@/components/controle/quickactions/PausaProfissionalModal';
import toast from 'react-hot-toast';
import { useAuth } from '@/contexts/AuthContext';
import type { Appointment } from '@/types';
import type { OperationalDaySummary, OperationalAttendance, OperationalQueueItem, OperationalAppointment, OperationalProfessional, OperationalAlert } from '@/types/operational-domain';

import { useOperationalState } from '@/hooks/useOperationalState';
import { useOperationalJourney } from '@/hooks/useOperationalJourney';
import { ClassicControlMode } from '@/components/controle/adaptive/ClassicControlMode';
import { OperationalModeShell } from '@/components/controle/adaptive/OperationalModeShell';
import { OperationalModeSwitcher } from '@/components/controle/adaptive/OperationalModeSwitcher';
import { ActiveOperationBadge } from '@/components/controle/lifecycle/ActiveOperationBadge';
import { EndOperationModal } from '@/components/controle/lifecycle/EndOperationModal';
import { OperationLifecycleOverlay } from '@/components/controle/lifecycle/OperationLifecycleOverlay';
import { CashMovementModal } from '@/components/controle/lifecycle/CashMovementModal';
import type { OperationalCashMovementType, OperationalJourneySummary } from '@/types/operationalJourney';

export function CentralOperacionalPage() {
    const navigate = useNavigate();
    const { isBarber, user } = useAuth();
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
    const [walkInOpen, setWalkInOpen] = useState(false);
    const [walkInInitialMode, setWalkInInitialMode] = useState<'now' | 'schedule'>('now');
    const [queuePanelOpen, setQueuePanelOpen] = useState(false);
    const [vendaOpen, setVendaOpen] = useState(false);
    const [bloquearOpen, setBloquearOpen] = useState(false);
    const [pausaOpen, setPausaOpen] = useState(false);
    const [pendingAppointmentId, setPendingAppointmentId] = useState<string | null>(null);
    const today = format(new Date(), 'yyyy-MM-dd');
    const context = useQuery({ queryKey: ['staff-context'], queryFn: staffApi.getContext });
    const appointments = useQuery({ queryKey: ['appointments-barber-day', today], queryFn: () => appointmentsApi.getBarber(today), refetchInterval: 15000 });
    const queueQuery = useQuery({ queryKey: ['appointments-queue', today], queryFn: () => appointmentsApi.getQueue(today), refetchInterval: 10000 });
    const operationalData = useMemo(() => mapOperationalData(appointments.data ?? [], queueQuery.data ?? [], context.data?.professionals ?? [], journeySummary), [appointments.data, queueQuery.data, context.data?.professionals, journeySummary]);
    const { summary, operations, queue, agenda, professionals, alerts } = operationalData;
    const refreshOperationalData = () => { void refreshJourney(); void appointments.refetch(); void queueQuery.refetch(); void context.refetch(); };
    const handleQuickAction = (actionId: string) => {
        switch (actionId) {
            case 'agendar':
                setWalkInInitialMode('schedule');
                setWalkInOpen(true);
                break;
            case 'fila':
                setWalkInInitialMode('now');
                setWalkInOpen(true);
                break;
            case 'iniciar':
                setQueuePanelOpen(true);
                break;
            case 'venda':
                setVendaOpen(true);
                break;
            case 'bloquear':
                setBloquearOpen(true);
                break;
            case 'pausa':
                setPausaOpen(true);
                break;
        }
    };
    const handleAppointmentAction = async (id: string, action: 'call' | 'start' | 'noShow' | 'complete' | 'cancel') => {
        if (pendingAppointmentId) return;
        setPendingAppointmentId(id);
        try {
            if (action === 'call') await appointmentsApi.call(id);
            if (action === 'start') await appointmentsApi.start(id);
            if (action === 'noShow') await appointmentsApi.noShow(id);
            if (action === 'complete') await appointmentsApi.complete(id);
            if (action === 'cancel') await appointmentsApi.cancel(id);
            toast.success(action === 'call' ? 'Cliente chamado.' : action === 'start' ? 'Atendimento iniciado.' : action === 'complete' ? 'Atendimento finalizado.' : action === 'cancel' ? 'Agendamento cancelado.' : 'Marcado como não compareceu.');
            refreshOperationalData();
        } catch (error) {
            toast.error(getErrorMessage(error, 'Não foi possível atualizar o atendimento.'));
        } finally {
            setPendingAppointmentId(null);
        }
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
                    onRefresh={refreshOperationalData}
                    isRefreshing={appointments.isFetching || queueQuery.isFetching || isJourneyRefreshing}
                    onQuickAction={handleQuickAction}
                    onCall={(id) => handleAppointmentAction(id, 'call')}
                    onStart={(id) => handleAppointmentAction(id, 'start')}
                    onNoShow={(id) => handleAppointmentAction(id, 'noShow')}
                    pendingAppointmentId={pendingAppointmentId}
                    onComplete={(id) => handleAppointmentAction(id, 'complete')}
                    onAddService={() => navigate('/agenda')}
                    canComplete={isBarber}
                />
            ) : (
                <OperationalModeShell
                    operations={operations}
                    queue={queue}
                    agenda={agenda}
                    professionals={professionals}
                    summary={summary}
                    onQuickAction={handleQuickAction}
                    onCall={(id) => handleAppointmentAction(id, 'call')}
                    onStart={(id) => handleAppointmentAction(id, 'start')}
                    onNoShow={(id) => handleAppointmentAction(id, 'noShow')}
                    pendingAppointmentId={pendingAppointmentId}
                    onComplete={(id) => handleAppointmentAction(id, 'complete')}
                    onAddService={() => navigate('/agenda')}
                    canComplete={isBarber}
                    onCancel={(id) => handleAppointmentAction(id, 'cancel')}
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
                    operatorName={user?.name}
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

            {walkInOpen && context.data && (
                <WalkInModal
                    context="Reception"
                    barberProfileId={context.data.barberProfileId}
                    professionals={context.data.professionals}
                    initialMode={walkInInitialMode}
                    onClose={() => setWalkInOpen(false)}
                    onCreated={() => {
                        setWalkInOpen(false);
                        refreshOperationalData();
                    }}
                />
            )}

            <AdaptiveQueuePanel
                isOpen={queuePanelOpen}
                onClose={() => setQueuePanelOpen(false)}
                queue={queue}
                pendingId={pendingAppointmentId}
                onCall={(id) => handleAppointmentAction(id, 'call')}
                onStart={(id) => handleAppointmentAction(id, 'start')}
                onNoShow={(id) => handleAppointmentAction(id, 'noShow')}
            />

            {vendaOpen && context.data && (
                <VendaRapidaModal
                    barberProfileId={context.data.barberProfileId}
                    operations={operations}
                    onClose={() => setVendaOpen(false)}
                    onSold={() => { setVendaOpen(false); refreshOperationalData(); }}
                />
            )}

            {bloquearOpen && context.data && (
                <BloquearHorarioModal
                    professionals={context.data.professionals}
                    onClose={() => setBloquearOpen(false)}
                    onBlocked={() => { setBloquearOpen(false); refreshOperationalData(); }}
                />
            )}

            {pausaOpen && context.data && (
                <PausaProfissionalModal
                    professionals={context.data.professionals}
                    onClose={() => setPausaOpen(false)}
                    onChanged={() => refreshOperationalData()}
                />
            )}
        </>
    );
}

function mapOperationalData(rows: Appointment[], queueRows: Appointment[], staff: { id: string; name: string; photoUrl?: string; operationalStatus: 'Offline' | 'Available' | 'Paused' }[], officialSummary: OperationalJourneySummary | null) {
    const customer = (row: Appointment) => ({ id: row.clientProfileId, name: row.clientName, phone: row.clientPhone });
    const service = (row: Appointment) => ({ id: row.serviceId, name: row.serviceName, durationMinutes: row.serviceDuration, price: row.servicePrice });
    const professionals: OperationalProfessional[] = staff.map(person => {
        const current = rows.find(row => row.status === 'InProgress' && row.professionalId === person.id);
        const presenceStatus = person.operationalStatus === 'Paused' ? 'PAUSA' : person.operationalStatus === 'Available' ? 'LIVRE' : 'AUSENTE';
        return { id: person.id, name: person.name, avatar: person.photoUrl, status: current ? 'OCUPADO' : presenceStatus, currentCustomerId: current?.clientProfileId, dayOccupationPercentage: 0, accumulatedDelayMinutes: 0 };
    });
    // Atendimento InProgress sem profissional atribuído (barbearia sem equipe, dono atende
    // sozinho) ainda é uma cadeira ocupada de verdade — não pode sumir do "Operação Agora"
    // só porque não tem Professional vinculado.
    const operations: OperationalAttendance[] = rows.filter(row => row.status === 'InProgress').map(row => {
        const elapsedMinutes = row.startedAt ? Math.max(0, Math.floor((Date.now() - new Date(row.startedAt).getTime()) / 60000)) : 0;
        const overtime = elapsedMinutes - row.serviceDuration;
        const professionalId = row.professionalId ?? 'owner';
        return {
            id: row.id, professionalId, professional: professionals.find(person => person.id === row.professionalId) ?? { id: professionalId, name: row.professionalName ?? 'Você', status: 'OCUPADO', dayOccupationPercentage: 0, accumulatedDelayMinutes: 0 }, customerId: row.clientProfileId, customer: customer(row), serviceId: row.serviceId, service: service(row), startTime: row.startedAt ?? row.scheduledAt, elapsedMinutes, estimatedTotalMinutes: row.serviceDuration, status: 'EM_ANDAMENTO', delayIndicator: overtime >= 20 ? 'CRITICAL' : overtime > 0 ? 'DELAYED' : 'ON_TIME', nextAction: 'Finalizar atendimento',
        };
    });
    const queue: OperationalQueueItem[] = queueRows.map((row, index) => ({ id: row.id, position: index + 1, customerId: row.clientProfileId, customer: customer(row), origin: 'AGENDADO', serviceId: row.serviceId, service: service(row), arrivalTime: row.arrivedAt ?? row.scheduledAt, waitingTimeMinutes: row.arrivedAt ? Math.max(0, Math.floor((Date.now() - new Date(row.arrivedAt).getTime()) / 60000)) : 0, preferredProfessionalId: row.professionalId, isPriority: false, status: row.calledAt ? 'CHAMADO' : 'AGUARDANDO' }));
    const agenda: OperationalAppointment[] = rows.map(row => ({ id: row.id, time: format(new Date(row.scheduledAt), 'HH:mm'), customerId: row.clientProfileId, customer: customer(row), serviceId: row.serviceId, service: service(row), professionalId: row.professionalId ?? '', professionalName: row.professionalName ?? 'Sem preferência', status: row.status === 'InProgress' ? 'EM_ATENDIMENTO' : row.status === 'Completed' ? 'FINALIZADO' : row.status === 'Cancelled' ? 'CANCELADO' : row.status === 'NoShow' ? 'AUSENTE' : row.status === 'Confirmed' ? (row.operationalStage === 'Called' ? 'CHAMADO' : row.operationalStage === 'Waiting' ? 'CHEGOU' : 'CONFIRMADO') : 'AGENDADO', delayMinutes: 0, hasConflict: false }));
    const completed = rows.filter(row => row.status === 'Completed');
    const alerts: OperationalAlert[] = [
        ...queue.filter(item => item.status === 'AGUARDANDO' && item.waitingTimeMinutes >= 15).map(item => ({
            id: `wait-${item.id}`, severity: item.waitingTimeMinutes >= 30 ? 'CRITICAL' as const : 'WARNING' as const, title: 'Cliente aguardando', description: `${item.customer.name} aguarda há ${item.waitingTimeMinutes} minutos.`, time: format(new Date(item.arrivalTime), 'HH:mm'), suggestedAction: 'Chamar cliente',
        })),
        ...operations.filter(item => item.delayIndicator !== 'ON_TIME').map(item => ({
            id: `delay-${item.id}`, severity: item.delayIndicator === 'CRITICAL' ? 'CRITICAL' as const : 'WARNING' as const, title: 'Atendimento acima do previsto', description: `${item.professional.name} está atendendo ${item.customer.name} além do tempo estimado.`, time: format(new Date(item.startTime), 'HH:mm'), suggestedAction: 'Ver atendimento',
        })),
    ];
    return { professionals, operations, queue, agenda, alerts, summary: { completed: officialSummary?.completedAppointments ?? completed.length, waiting: queue.length, inProgress: operations.length, upcoming: rows.filter(row => row.status === 'Pending' || row.operationalStage === 'AwaitingArrival').length, avgWaitingTimeMinutes: queue.length ? Math.round(queue.reduce((sum, item) => sum + item.waitingTimeMinutes, 0) / queue.length) : 0, dailyRevenue: officialSummary?.totalRevenue ?? completed.reduce((sum, row) => sum + row.servicePrice + (row.upsellsTotal ?? 0), 0) } as OperationalDaySummary };
}
