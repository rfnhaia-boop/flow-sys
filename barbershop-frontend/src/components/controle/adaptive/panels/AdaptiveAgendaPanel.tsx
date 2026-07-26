'use client';

import type { OperationalAppointment, OperationalProfessional } from '@/types/operational-domain';
import { DailyAgendaTimeline } from '@/components/controle/DailyAgendaTimeline';
import { DailyAgendaGrid } from '@/components/controle/DailyAgendaGrid';
import { MonthlyAgendaCalendar } from '@/components/controle/MonthlyAgendaCalendar';
import { motion, AnimatePresence } from 'framer-motion';
import { X, List, Grid, Calendar as CalendarIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface Props {
    isOpen: boolean;
    onClose: () => void;
    agenda: OperationalAppointment[];
    professionals?: OperationalProfessional[];
    isEmbedded?: boolean;
    onStart: (id: string) => Promise<void>;
    onComplete: (id: string) => Promise<void>;
    onCancel: (id: string) => Promise<void>;
    onOpenAgenda: () => void;
    pendingAppointmentId?: string | null;
    canComplete: boolean;
}

export function AdaptiveAgendaPanel({ isOpen, onClose, agenda, professionals = [], isEmbedded = false, onStart, onComplete, onCancel, onOpenAgenda, pendingAppointmentId, canComplete }: Props) {
    const panelRef = useRef<HTMLDivElement>(null);
    const [viewMode, setViewMode] = useState<'timeline' | 'grid' | 'calendar'>('timeline');

    useEffect(() => {
        if (isOpen && !isEmbedded) {
            panelRef.current?.focus();
            const handleKeyDown = (e: KeyboardEvent) => {
                if (e.key === 'Escape') onClose();
            };
            window.addEventListener('keydown', handleKeyDown);
            return () => window.removeEventListener('keydown', handleKeyDown);
        }
    }, [isOpen, onClose, isEmbedded]);

    useEffect(() => {
        if (professionals.length === 0 && viewMode === 'grid') setViewMode('timeline');
    }, [professionals.length, viewMode]);

    const headerContent = (
        <div className="flex items-center justify-between p-6 border-b border-white/10 shrink-0 bg-black/20">
            <div>
                <h2 className="text-xl font-bold text-white flex items-center gap-3">
                    Agenda
                    <div className="flex items-center bg-black/40 rounded-lg p-1 border border-white/5">
                        <button 
                            onClick={() => setViewMode('timeline')}
                            className={`p-1.5 rounded-md flex items-center justify-center transition-colors ${viewMode === 'timeline' ? 'bg-cyan-500 text-black shadow-lg' : 'text-gray-400 hover:text-white hover:bg-white/5'}`}
                            title="Visão em Lista"
                        >
                            <List className="w-4 h-4" />
                        </button>
                        <button 
                            disabled
                            className="p-1.5 rounded-md flex items-center justify-center text-gray-600 cursor-not-allowed"
                            title="Visão mensal indisponível até existir consulta real por período"
                        >
                            <CalendarIcon className="w-4 h-4" />
                        </button>
                        <button 
                            onClick={() => setViewMode('grid')}
                            disabled={professionals.length === 0}
                            className={`p-1.5 rounded-md flex items-center justify-center transition-colors ${viewMode === 'grid' ? 'bg-cyan-500 text-black shadow-lg' : 'text-gray-400 hover:text-white hover:bg-white/5'}`}
                            title="Visão em Grade (Diária)"
                        >
                            <Grid className="w-4 h-4" />
                        </button>
                    </div>
                </h2>
                <p className="text-sm text-gray-400 font-medium mt-1">{agenda.length} compromissos registrados hoje</p>
            </div>
            {!isEmbedded && (
                <button 
                    onClick={onClose}
                    className="p-2.5 bg-white/5 hover:bg-white/10 rounded-full transition-colors text-white focus:ring-2 focus:ring-cyan-500"
                    aria-label="Fechar agenda"
                >
                    <X className="w-5 h-5" />
                </button>
            )}
        </div>
    );

    const bodyContent = (
        <div className="flex-1 overflow-y-auto p-6 min-h-0 bg-[#050505]">
            {viewMode === 'timeline' ? (
                <DailyAgendaTimeline agenda={agenda} />
            ) : viewMode === 'grid' && professionals.length > 0 ? (
                <DailyAgendaGrid agenda={agenda} professionals={professionals} onStart={onStart} onComplete={onComplete} onCancel={onCancel} onOpenAgenda={onOpenAgenda} pendingAppointmentId={pendingAppointmentId} canComplete={canComplete} />
            ) : (
                <MonthlyAgendaCalendar agenda={agenda} professionals={professionals} />
            )}
        </div>
    );

    if (isEmbedded) {
        return (
            <div className="flex-1 flex flex-col min-h-0 bg-transparent h-full">
                {headerContent}
                {bodyContent}
            </div>
        );
    }

    return (
        <>
            <AnimatePresence>
                {isOpen && (
                    <motion.div 
                        key="agenda-bg"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
                        onClick={onClose}
                    />
                )}
            </AnimatePresence>
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        key="agenda-panel"
                        initial={{ opacity: 0, y: 50 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 50 }}
                        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                        className={`fixed inset-x-0 bottom-0 md:inset-auto md:top-0 md:right-0 md:bottom-0 ${viewMode === 'grid' ? 'w-full md:w-[95vw] md:max-w-6xl' : viewMode === 'calendar' ? 'w-full md:w-[600px]' : 'w-full md:w-[450px]'} max-h-[90vh] md:max-h-none bg-[#0a0a0a] border-t md:border-t-0 md:border-l border-white/10 rounded-t-3xl md:rounded-none z-50 shadow-[0_-20px_50px_rgba(0,0,0,0.8)] md:shadow-[0_0_50px_rgba(0,0,0,0.8)] flex flex-col focus:outline-none transition-all duration-300`}
                        tabIndex={-1}
                        ref={panelRef}
                        aria-label="Painel de Agenda do Dia"
                    >
                        {headerContent}
                        {bodyContent}
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    );
}
