'use client';

import type { OperationalAppointment, OperationalProfessional } from '@/types/operational-domain';
import { Clock, User, X, CheckSquare, Play, AlertCircle } from 'lucide-react';
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface Props {
    agenda: OperationalAppointment[];
    professionals: OperationalProfessional[];
    onStart: (id: string) => Promise<void>;
    onComplete: (id: string) => Promise<void>;
    onCancel: (id: string) => Promise<void>;
    onOpenAgenda: () => void;
    pendingAppointmentId?: string | null;
    canComplete: boolean;
}

export function DailyAgendaGrid({ agenda, professionals, onStart, onComplete, onCancel, onOpenAgenda, pendingAppointmentId, canComplete }: Props) {
    const [selectedAppt, setSelectedAppt] = useState<OperationalAppointment | null>(null);

    // Definir os horarios (09:00 ate 19:00, de 30 em 30 min)
    const startHour = 9;
    const endHour = 19;
    
    const timeSlots: string[] = [];
    for (let h = startHour; h < endHour; h++) {
        const hourStr = h.toString().padStart(2, '0');
        timeSlots.push(`${hourStr}:00`);
        timeSlots.push(`${hourStr}:30`);
    }

    const getRowStart = (time: string) => {
        const index = timeSlots.indexOf(time);
        return index !== -1 ? index + 2 : -1;
    };

    const getRowSpan = (durationMinutes: number) => {
        return Math.max(1, Math.ceil(durationMinutes / 30));
    };

    // Calcular overlaps para ajustar layout
    const overlapData: Record<string, { count: number; index: number }> = {};
    professionals.forEach(prof => {
        const profAppts = agenda.filter(a => a.professionalId === prof.id);
        profAppts.forEach(appt => {
            const rowStart = getRowStart(appt.time);
            const rowEnd = rowStart + getRowSpan(appt.service.durationMinutes);
            
            const overlapping = profAppts.filter(other => {
                if (other.id === appt.id) return false;
                const otherStart = getRowStart(other.time);
                const otherEnd = otherStart + getRowSpan(other.service.durationMinutes);
                return Math.max(rowStart, otherStart) < Math.min(rowEnd, otherEnd);
            });
            
            const allOverlapping = [appt, ...overlapping].sort((a, b) => a.time.localeCompare(b.time));
            overlapData[appt.id] = {
                count: allOverlapping.length,
                index: allOverlapping.findIndex(a => a.id === appt.id)
            };
        });
    });

    return (
        <div className="w-full h-full relative">
            <div className="w-full h-full overflow-auto bg-[#0a0a0a]/30 backdrop-blur-2xl rounded-2xl border border-white/10 p-4 shadow-[0_8px_32px_rgba(0,0,0,0.4)]">
                <div 
                    className="grid gap-x-1 gap-y-0 relative min-w-[700px]"
                    style={{ 
                        gridTemplateColumns: `60px repeat(${professionals.length}, minmax(180px, 1fr))`,
                        gridTemplateRows: `60px repeat(${timeSlots.length}, minmax(40px, auto))`
                    }}
                >
                    {/* Cabecalho: Celula Vazia */}
                    <div className="sticky top-0 z-20 bg-black/80 backdrop-blur-md border-b border-white/10" />

                    {/* Cabecalho: Profissionais */}
                    {professionals.map((prof, i) => (
                        <div 
                            key={prof.id} 
                            className="sticky top-0 z-20 bg-black/80 backdrop-blur-md border-b border-white/10 p-2 flex flex-col items-center justify-center text-center overflow-hidden"
                            style={{ gridColumn: i + 2, gridRow: 1 }}
                        >
                            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-cyan-500/20 to-cyan-500/5 border border-cyan-500/20 flex items-center justify-center text-cyan-400 font-bold mb-1.5 shadow-inner">
                                {prof.name.charAt(0)}
                            </div>
                            <span className="text-xs font-bold text-white tracking-wide truncate w-full px-2" title={prof.name}>{prof.name}</span>
                        </div>
                    ))}

                    {/* Linhas de Horario */}
                    {timeSlots.map((time, idx) => (
                        <div 
                            key={`time-${time}`}
                            className="sticky left-0 z-10 flex items-start justify-center border-b border-white/5 bg-black/50 backdrop-blur-sm pt-2"
                            style={{ gridColumn: 1, gridRow: idx + 2 }}
                        >
                            <span className="text-[10px] font-bold text-gray-500">{time}</span>
                        </div>
                    ))}

                    {/* Grid Background Lines */}
                    {timeSlots.map((time, idx) => (
                        <div 
                            key={`bg-${time}`}
                            className="border-b border-white/5 pointer-events-none"
                            style={{ gridColumn: `2 / span ${professionals.length}`, gridRow: idx + 2 }}
                        />
                    ))}

                    {/* Linha do Tempo Atual (Mock 14:15) */}
                    <div 
                        className="pointer-events-none z-30 w-full relative"
                        style={{ 
                            gridColumn: `1 / span ${professionals.length + 1}`, 
                            gridRow: getRowStart('14:00')
                        }}
                    >
                        <div className="absolute left-0 right-0 flex items-center -mt-2.5" style={{ top: '50%' }}>
                            <div className="w-[60px] flex justify-center">
                                <span className="text-[10px] font-black text-black bg-cyan-400 px-1.5 py-0.5 rounded shadow-[0_0_15px_rgba(34,211,238,0.8)]">
                                    14:15
                                </span>
                            </div>
                            <div className="flex-1 h-0.5 bg-cyan-400 shadow-[0_0_15px_rgba(34,211,238,0.8)]" />
                        </div>
                    </div>

                    {/* Compromissos (Chips) */}
                    {agenda.map((appt) => {
                        const profIndex = professionals.findIndex(p => p.id === appt.professionalId);
                        if (profIndex === -1) return null;

                        const rowStart = getRowStart(appt.time);
                        if (rowStart === -1) return null;

                        const span = getRowSpan(appt.service.durationMinutes);
                        const overlap = overlapData[appt.id] || { count: 1, index: 0 };
                        
                        const widthPct = 100 / overlap.count;
                        const marginLeftPct = (100 / overlap.count) * overlap.index;

                        const isRunning = appt.status === 'EM_ATENDIMENTO';
                        const isWaiting = appt.status === 'CHEGOU';
                        const hasConflict = appt.hasConflict;

                        return (
                            <div 
                                key={appt.id}
                                onClick={() => setSelectedAppt(appt)}
                                className={`relative rounded-lg p-2 flex flex-col overflow-hidden transition-all cursor-pointer group hover:scale-[1.02] hover:z-20 shadow-lg ${
                                    hasConflict ? 'border-2 border-red-500' :
                                    isRunning ? 'bg-cyan-500/20 border border-cyan-500/40 hover:bg-cyan-500/30' :
                                    isWaiting ? 'bg-green-500/20 border border-green-500/40 hover:bg-green-500/30' :
                                    'bg-white/5 border border-white/10 hover:bg-white/10'
                                }`}
                                style={{ 
                                    gridColumn: profIndex + 2, 
                                    gridRow: `${rowStart} / span ${span}`,
                                    zIndex: hasConflict ? 25 : 15 + overlap.index,
                                    width: `calc(${widthPct}% - 4px)`,
                                    marginLeft: `calc(${marginLeftPct}% + 2px)`,
                                    marginTop: '2px',
                                    marginBottom: '2px',
                                    ...(hasConflict ? {
                                        backgroundImage: 'repeating-linear-gradient(45deg, rgba(239,68,68,0.15), rgba(239,68,68,0.15) 10px, rgba(239,68,68,0.3) 10px, rgba(239,68,68,0.3) 20px)'
                                    } : {})
                                }}
                            >
                                <div className="flex justify-between items-start mb-0.5 relative z-10">
                                    <span className={`text-xs font-bold truncate pr-1 ${hasConflict ? 'text-white drop-shadow-md' : 'text-white'}`} title={appt.customer.name}>{appt.customer.name}</span>
                                    {hasConflict && <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0 drop-shadow-[0_0_5px_rgba(239,68,68,0.8)]" />}
                                </div>
                                
                                <span className="text-[9px] text-gray-300 truncate font-medium">{appt.service.name}</span>
                                
                                {span > 1 && (
                                    <div className="mt-auto pt-1">
                                        <span className="text-[9px] font-bold bg-black/40 px-1.5 py-0.5 rounded text-gray-400">
                                            {appt.time} ({appt.service.durationMinutes}m)
                                        </span>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Modal de Detalhes do Agendamento */}
            <AnimatePresence>
                {selectedAppt && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 overflow-hidden">
                        <motion.div 
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.4 }}
                            className="absolute inset-0 bg-black/80 backdrop-blur-md"
                            onClick={() => setSelectedAppt(null)}
                        >
                            {/* Iluminação Holográfica Ambiental */}
                            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[100vw] md:w-[800px] h-[800px] bg-cyan-600/10 blur-[150px] rounded-full pointer-events-none" />
                        </motion.div>
                        <motion.div 
                            initial={{ opacity: 0, scale: 0.95, y: 30 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 30 }}
                            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                            className="relative w-full max-w-md bg-[#050505]/70 backdrop-blur-3xl border border-white/5 rounded-[2rem] shadow-[0_20px_60px_rgba(0,0,0,0.8)] overflow-hidden flex flex-col"
                        >
                            {/* Header Superior Sem Bordas Duras */}
                            <div className="p-8 pb-6 flex justify-between items-start relative z-10">
                                <div>
                                    <div className="flex items-center gap-2 mb-3">
                                        <span className="text-xs font-black px-3 py-1.5 rounded-lg bg-white/5 text-gray-300 backdrop-blur-sm border border-white/10">{selectedAppt.time}</span>
                                        <span className={`text-[10px] font-black uppercase tracking-widest px-3 py-1.5 rounded-lg border backdrop-blur-sm ${
                                            selectedAppt.status === 'EM_ATENDIMENTO' ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30' :
                                            selectedAppt.status === 'CHEGOU' ? 'bg-green-500/10 text-green-400 border-green-500/30' :
                                            'bg-white/5 text-gray-400 border-white/10'
                                        }`}>
                                            {selectedAppt.status.replace('_', ' ')}
                                        </span>
                                    </div>
                                    <h3 className="text-3xl font-black text-white tracking-wide">{selectedAppt.customer.name}</h3>
                                    <p className="text-sm text-cyan-400 font-bold flex items-center gap-1.5 mt-2 opacity-90">
                                        <User className="w-4 h-4" /> com {selectedAppt.professionalName}
                                    </p>
                                </div>
                                <button 
                                    onClick={() => setSelectedAppt(null)}
                                    className="p-3 bg-white/5 hover:bg-white/10 rounded-full transition-all text-white hover:scale-105 active:scale-95 border border-white/10 shadow-[0_0_15px_rgba(255,255,255,0.05)] backdrop-blur-md"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            <div className="px-8 pb-8 flex flex-col gap-6 relative z-10">
                                {/* Detalhes Fluídos */}
                                <div className="relative pt-6 border-t border-white/5">
                                    <h4 className="text-lg font-black text-white tracking-wide mb-4">{selectedAppt.service.name}</h4>
                                    
                                    <div className="flex items-center justify-between">
                                        <div className="flex flex-col">
                                            <span className="text-[10px] text-gray-500 uppercase font-black tracking-widest mb-1">Duração</span>
                                            <span className="text-xl font-bold text-gray-300">{selectedAppt.service.durationMinutes} <span className="text-sm font-medium text-gray-500">min</span></span>
                                        </div>
                                        {selectedAppt.delayMinutes > 0 && (
                                            <div className="flex flex-col items-end">
                                                <span className="text-[10px] text-red-500/70 uppercase font-black tracking-widest mb-1">Atraso</span>
                                                <span className="text-xl font-black text-red-400 flex items-center gap-1.5 drop-shadow-[0_0_10px_rgba(239,68,68,0.5)]">
                                                    <AlertCircle className="w-4 h-4" /> {selectedAppt.delayMinutes} <span className="text-sm font-medium text-red-500/70">min</span>
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-3 mt-4">
                                    {selectedAppt.status === 'CHAMADO' && (
                                        <motion.button 
                                            whileHover={{ scale: 1.02 }}
                                            whileTap={{ scale: 0.98 }}
                                            onClick={() => void onStart(selectedAppt.id)}
                                            disabled={pendingAppointmentId === selectedAppt.id}
                                            className="col-span-2 flex items-center justify-center gap-2 px-4 py-4 bg-gradient-to-r from-cyan-500 to-cyan-400 text-black rounded-full font-black tracking-widest uppercase transition-all shadow-[0_0_40px_rgba(34,211,238,0.3)] hover:shadow-[0_0_60px_rgba(34,211,238,0.5)] disabled:opacity-40"
                                        >
                                            <Play className="w-5 h-5 fill-black" />
                                            INICIAR ATENDIMENTO
                                        </motion.button>
                                    )}
                                    {selectedAppt.status === 'EM_ATENDIMENTO' && (
                                        <motion.button 
                                            whileHover={{ scale: 1.02 }}
                                            whileTap={{ scale: 0.98 }}
                                            onClick={() => void onComplete(selectedAppt.id)}
                                            disabled={!canComplete || pendingAppointmentId === selectedAppt.id}
                                            className="col-span-2 flex items-center justify-center gap-2 px-4 py-4 bg-gradient-to-r from-green-500 to-green-400 text-black rounded-full font-black tracking-widest uppercase transition-all shadow-[0_0_40px_rgba(34,197,94,0.3)] hover:shadow-[0_0_60px_rgba(34,197,94,0.5)] disabled:opacity-40"
                                        >
                                            <CheckSquare className="w-5 h-5" />
                                            FINALIZAR
                                        </motion.button>
                                    )}
                                    <motion.button 
                                        whileHover={{ scale: 1.05 }}
                                        whileTap={{ scale: 0.95 }}
                                        onClick={onOpenAgenda}
                                        className="flex items-center justify-center gap-2 px-4 py-3 bg-white/5 hover:bg-white/10 text-white rounded-full font-bold transition-all text-sm border border-white/10 backdrop-blur-md"
                                    >
                                        Editar
                                    </motion.button>
                                    <motion.button 
                                        whileHover={{ scale: 1.05 }}
                                        whileTap={{ scale: 0.95 }}
                                        onClick={() => void onCancel(selectedAppt.id)}
                                        disabled={pendingAppointmentId === selectedAppt.id || selectedAppt.status === 'FINALIZADO' || selectedAppt.status === 'CANCELADO'}
                                        className="flex items-center justify-center gap-2 px-4 py-3 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-full font-bold transition-all text-sm border border-red-500/20 backdrop-blur-md disabled:opacity-40"
                                    >
                                        Cancelar
                                    </motion.button>
                                </div>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
}
