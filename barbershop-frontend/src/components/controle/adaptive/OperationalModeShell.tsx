import { useState, useEffect } from 'react';
import type { OperationalAttendance, OperationalQueueItem, OperationalAppointment, OperationalProfessional, OperationalAlert, OperationalDaySummary } from '@/types/operational-domain';
import { OperationalAmbientBackground } from './OperationalAmbientBackground';
import { LiveOperationBoard } from '../LiveOperationBoard';
import { IntelligentHeader } from '../IntelligentHeader';
import { AdaptiveQueuePanel } from './panels/AdaptiveQueuePanel';
import { AdaptiveAgendaPanel } from './panels/AdaptiveAgendaPanel';
import { AdaptiveActionPanel } from './panels/AdaptiveActionPanel';
import { AdaptiveTeamPanel } from './panels/AdaptiveTeamPanel';
import { AdaptiveBackgroundPanel, BACKGROUND_OPTIONS } from './panels/AdaptiveBackgroundPanel';
import { Users, Clock, CalendarDays, Image as ImageIcon } from 'lucide-react';

interface Props {
    operations: OperationalAttendance[];
    queue: OperationalQueueItem[];
    agenda: OperationalAppointment[];
    professionals: OperationalProfessional[];
    summary: OperationalDaySummary;
    onQuickAction: (actionId: string) => void;
    onCall: (id: string) => Promise<void>;
    onStart: (id: string) => Promise<void>;
    onNoShow: (id: string) => Promise<void>;
    pendingAppointmentId?: string | null;
    onComplete: (id: string) => Promise<void>;
    onAddService: () => void;
    canComplete: boolean;
    onCancel: (id: string) => Promise<void>;
}

export function OperationalModeShell({ operations, queue, agenda, professionals, summary, onQuickAction, onCall, onStart, onNoShow, pendingAppointmentId, onComplete, onAddService, canComplete, onCancel }: Props) {
    const [activePanel, setActivePanel] = useState<'queue' | 'agenda' | 'team' | 'action' | 'bg' | null>(null);
    const [actionId, setActionId] = useState<string | null>(null);
    const [selectedBg, setSelectedBg] = useState<string>('default');

    const [previewBg, setPreviewBg] = useState<string | null>(null);

    // Carregar fundo salvo (se houver)
    useEffect(() => {
        const savedBg = localStorage.getItem('@nexus:op_bg');
        if (savedBg) setSelectedBg(savedBg);
    }, []);

    const handleSelectBg = (id: string) => {
        setSelectedBg(id);
        setPreviewBg(null);
        localStorage.setItem('@nexus:op_bg', id);
    };

    const closePanels = () => {
        setActivePanel(null);
        setActionId(null);
        setPreviewBg(null);
    };

    const currentBgOption = BACKGROUND_OPTIONS.find(b => b.id === (previewBg || selectedBg)) || BACKGROUND_OPTIONS[0];

    return (
        <div className="fixed inset-0 z-10 flex flex-col bg-[#020202] overflow-hidden selection:bg-cyan-500/30">
            
            {/* Fundo Dinâmico */}
            {currentBgOption.id === 'default' ? (
                <OperationalAmbientBackground />
            ) : (
                <div 
                    className="absolute inset-0 z-0 bg-[#0f172a] bg-cover bg-center transition-all duration-300"
                    style={{ backgroundImage: `url('${currentBgOption.path}')` }}
                >
                    {/* Overlay escuro balanceado para legibilidade e beleza */}
                    <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
                </div>
            )}

            {/* Layout Principal Centralizado */}
            <div className="flex-1 w-full max-w-screen-2xl mx-auto px-3 md:px-6 py-4 md:py-6 flex flex-col relative z-20">
                
                {/* 1. Header Inteligente */}
                <div className="shrink-0 mb-6 md:mb-8">
                    <IntelligentHeader 
                        operations={operations} 
                        queue={queue} 
                        summary={summary} 
                        onNewAction={() => setActivePanel('action')}
                    />
                </div>

                {/* 2. Centro: Operação Agora (Cards Gigantes) */}
                <div className="flex-1 flex flex-col items-center justify-center min-h-0">
                    <div className="w-full max-w-6xl">
                        <div className="flex items-center justify-between mb-4 md:mb-6 opacity-80 px-2 md:px-0">
                            <div className="flex items-center gap-3">
                                <div className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-pulse shadow-[0_0_10px_rgba(34,211,238,0.5)] transform-gpu" />
                                <h2 className="text-lg md:text-xl font-bold text-white tracking-wide">Operação Agora</h2>
                            </div>
                        </div>
                        <LiveOperationBoard operations={operations} onComplete={onComplete} onAddService={onAddService} pendingAppointmentId={pendingAppointmentId} canComplete={canComplete} />
                    </div>
                </div>

                {/* 3. Gatilhos / Dock Inferior */}
                <div className="shrink-0 mt-4 md:mt-8 flex justify-center pb-2 md:pb-0">
                    <div className="flex items-center gap-1 md:gap-3 p-1.5 md:p-2 bg-white/[0.03] backdrop-blur-2xl border border-white/10 rounded-2xl md:rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] overflow-x-auto max-w-full no-scrollbar">
                        <button 
                            onClick={() => setActivePanel('team')}
                            className="group flex flex-col md:flex-row items-center justify-center gap-1.5 md:gap-2 w-16 h-16 md:w-auto md:h-auto md:px-6 md:py-4 rounded-xl hover:bg-white/10 transition-colors duration-300 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                        >
                            <Users className="w-5 h-5 text-gray-400 group-hover:text-white transition-colors duration-300" />
                            <span className="text-[10px] md:text-sm font-semibold">Equipe</span>
                        </button>
                        
                        <div className="w-px h-8 md:h-10 bg-gradient-to-b from-transparent via-white/10 to-transparent mx-1" />
                        
                        <button 
                            onClick={() => setActivePanel('queue')}
                            className="group relative flex flex-col md:flex-row items-center justify-center gap-1.5 md:gap-2 w-16 h-16 md:w-auto md:h-auto md:px-6 md:py-4 rounded-xl hover:bg-white/10 transition-colors duration-300 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                        >
                            <Clock className="w-5 h-5 text-green-400 group-hover:text-green-300 transition-colors duration-300" />
                            <span className="text-[10px] md:text-sm font-semibold hidden md:block">Fila</span>
                            <span className="absolute top-1 right-1 md:relative md:top-auto md:right-auto md:ml-1 bg-green-500/20 border border-green-500/30 text-green-400 py-0.5 px-1.5 md:px-2 rounded-full text-[10px] md:text-xs font-black">{queue.length}</span>
                        </button>
                        
                        <div className="w-px h-8 md:h-10 bg-gradient-to-b from-transparent via-white/10 to-transparent mx-1" />
                        
                        <button 
                            onClick={() => setActivePanel('agenda')}
                            className="group flex flex-col md:flex-row items-center justify-center gap-1.5 md:gap-2 w-16 h-16 md:w-auto md:h-auto md:px-6 md:py-4 rounded-xl hover:bg-white/10 transition-colors duration-300 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                        >
                            <CalendarDays className="w-5 h-5 text-blue-400 group-hover:text-blue-300 transition-colors duration-300" />
                            <span className="text-[10px] md:text-sm font-semibold">Agenda</span>
                        </button>
                        
                        <div className="w-px h-8 md:h-10 bg-gradient-to-b from-transparent via-white/10 to-transparent mx-1 hidden md:block" />
                        
                        <button 
                            onClick={() => setActivePanel('bg')}
                            className="group flex flex-col md:flex-row items-center justify-center gap-1.5 md:gap-2 w-16 h-16 md:w-auto md:h-auto md:px-6 md:py-4 rounded-xl hover:bg-white/10 transition-colors duration-300 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 hidden md:flex"
                            title="Trocar Fundo"
                        >
                            <ImageIcon className="w-5 h-5 text-purple-400 group-hover:text-purple-300 transition-colors duration-300" />
                            <span className="text-[10px] md:text-sm font-semibold">Fundos</span>
                        </button>
                    </div>
                </div>
            </div>

            {/* Modais Centralizados (Ícones) */}
            <AdaptiveTeamPanel isOpen={activePanel === 'team'} onClose={closePanels} professionals={professionals} />
            <AdaptiveQueuePanel isOpen={activePanel === 'queue'} onClose={closePanels} queue={queue} onCall={onCall} onStart={onStart} onNoShow={onNoShow} pendingId={pendingAppointmentId} />
            <AdaptiveAgendaPanel isOpen={activePanel === 'agenda'} onClose={closePanels} agenda={agenda} professionals={professionals} onStart={onStart} onComplete={onComplete} onCancel={onCancel} onOpenAgenda={onAddService} pendingAppointmentId={pendingAppointmentId} canComplete={canComplete} />
            <AdaptiveActionPanel
                isOpen={activePanel === 'action'}
                actionId={actionId}
                onClose={closePanels}
                onAction={(id) => {
                    closePanels();
                    onQuickAction(id);
                }}
            />
            <AdaptiveBackgroundPanel 
                isOpen={activePanel === 'bg'} 
                onClose={closePanels} 
                selectedBg={selectedBg} 
                onSelectBg={handleSelectBg} 
                onPreviewBg={setPreviewBg}
            />
        </div>
    );
}
