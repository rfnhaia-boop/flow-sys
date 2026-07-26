'use client';

import { useState, useEffect } from 'react';
import type { 
    OperationalDaySummary, 
    OperationalAttendance, 
    OperationalQueueItem, 
    OperationalAppointment, 
    OperationalProfessional, 
    OperationalAlert 
} from '@/types/operational-domain';

import { OperationalHeader } from '../OperationalHeader';
import { OperationalSummary } from '../OperationalSummary';
import { LiveOperationBoard } from '../LiveOperationBoard';
import { QuickActionsPanel } from '../QuickActionsPanel';
import { WaitingQueueTable } from '../WaitingQueueTable';
import { DailyAgendaTimeline } from '../DailyAgendaTimeline';
import { ProfessionalStatusGrid } from '../ProfessionalStatusGrid';
import { OperationalAlerts } from '../OperationalAlerts';
import { BACKGROUND_OPTIONS } from './panels/AdaptiveBackgroundPanel';

interface Props {
    summary: OperationalDaySummary;
    operations: OperationalAttendance[];
    queue: OperationalQueueItem[];
    agenda: OperationalAppointment[];
    professionals: OperationalProfessional[];
    alerts: OperationalAlert[];
    onRefresh: () => void;
    isRefreshing: boolean;
    onQuickAction: (actionId: string) => void;
    onCall: (id: string) => Promise<void>;
    onStart: (id: string) => Promise<void>;
    onNoShow: (id: string) => Promise<void>;
    pendingAppointmentId?: string | null;
    onComplete: (id: string) => Promise<void>;
    onAddService: () => void;
    canComplete: boolean;
}

export function ClassicControlMode({ summary, operations, queue, agenda, professionals, alerts, onRefresh, isRefreshing, onQuickAction, onCall, onStart, onNoShow, pendingAppointmentId, onComplete, onAddService, canComplete }: Props) {
    const [selectedBg, setSelectedBg] = useState<string>('default');

    useEffect(() => {
        const savedBg = localStorage.getItem('@nexus:op_bg');
        if (savedBg) setSelectedBg(savedBg);
    }, []);

    const currentBgOption = BACKGROUND_OPTIONS.find(b => b.id === selectedBg) || BACKGROUND_OPTIONS[0];

    return (
        <div className="min-h-screen bg-[#020202] text-white pb-20 relative overflow-hidden selection:bg-cyan-500/30">
            {/* Background Premium Layer */}
            {currentBgOption.id === 'default' ? (
                <div className="fixed inset-0 z-0 pointer-events-none">
                    <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-cyan-600/10 blur-[120px] rounded-full mix-blend-screen" />
                    <div className="absolute bottom-[-20%] right-[-10%] w-[60%] h-[60%] bg-blue-600/5 blur-[150px] rounded-full mix-blend-screen" />
                    <div className="absolute top-[40%] left-[60%] w-[30%] h-[30%] bg-purple-600/5 blur-[100px] rounded-full mix-blend-screen" />
                    <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff05_1px,transparent_1px),linear-gradient(to_bottom,#ffffff05_1px,transparent_1px)] bg-[size:3rem_3rem] [mask-image:radial-gradient(ellipse_60%_60%_at_50%_50%,#000_70%,transparent_100%)]" />
                    <div className="absolute inset-0 bg-black/20" />
                </div>
            ) : (
                <div 
                    className="fixed inset-0 z-0 bg-[#0f172a] bg-cover bg-center transition-all duration-300 pointer-events-none"
                    style={{ backgroundImage: `url('${currentBgOption.path}')` }}
                >
                    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
                </div>
            )}

            <div className="relative z-10">
                <OperationalHeader onRefresh={onRefresh} isRefreshing={isRefreshing} />

                <main className="max-w-screen-2xl mx-auto px-4 lg:px-6 py-6 flex flex-col gap-6">
                    <QuickActionsPanel onAction={onQuickAction} />
                    <OperationalSummary summary={summary} />

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                        
                        <div className="lg:col-span-8 flex flex-col gap-6">
                            <section>
                                <h2 className="text-lg font-bold mb-4 text-white">Operação Agora</h2>
                                <LiveOperationBoard operations={operations} onComplete={onComplete} onAddService={onAddService} pendingAppointmentId={pendingAppointmentId} canComplete={canComplete} />
                            </section>

                            <section className="bg-white/5 border border-white/10 rounded-3xl overflow-hidden backdrop-blur-md">
                                <div className="p-5 border-b border-white/10 bg-black/20 flex justify-between items-center">
                                    <h2 className="text-md font-bold text-white flex items-center gap-2">
                                        Fila de Espera <span className="px-2 py-0.5 bg-white/10 rounded-full text-xs">{queue.length}</span>
                                    </h2>
                                </div>
                                <WaitingQueueTable queue={queue} onCall={onCall} onStart={onStart} onNoShow={onNoShow} pendingId={pendingAppointmentId} />
                            </section>
                            
                            <section>
                                <h2 className="text-lg font-bold mb-4 text-white mt-2">Equipe Hoje</h2>
                                <ProfessionalStatusGrid professionals={professionals} />
                            </section>
                        </div>

                        <div className="lg:col-span-4 flex flex-col gap-6">
                            <OperationalAlerts alerts={alerts} />

                            <section className="bg-white/5 border border-white/10 rounded-3xl flex-1 flex flex-col overflow-hidden backdrop-blur-md">
                                <div className="p-5 border-b border-white/10 bg-black/20 sticky top-0 z-10">
                                    <h2 className="text-md font-bold text-white">Agenda do Dia</h2>
                                </div>
                                <div className="p-4 overflow-y-auto" style={{ maxHeight: '600px' }}>
                                    <DailyAgendaTimeline agenda={agenda} />
                                </div>
                            </section>
                        </div>
                    </div>
                </main>
            </div>
        </div>
    );
}
