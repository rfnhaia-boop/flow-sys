'use client';

import type { OperationalAppointment } from '@/types/operational-domain';
import { Calendar, User, Clock, AlertCircle } from 'lucide-react';
import { motion } from 'framer-motion';

interface DailyAgendaTimelineProps {
    agenda: OperationalAppointment[];
}

export function DailyAgendaTimeline({ agenda }: DailyAgendaTimelineProps) {
    if (agenda.length === 0) {
        return (
            <div className="p-6 text-center text-gray-500 text-sm font-medium">
                Nenhum agendamento para hoje.
            </div>
        );
    }

    const getStatusStyle = (status: string, hasConflict: boolean) => {
        if (hasConflict) return 'border-red-500/30 bg-red-500/5 hover:bg-red-500/10';
        switch (status) {
            case 'EM_ATENDIMENTO': return 'border-cyan-500/30 bg-cyan-500/5 hover:bg-cyan-500/10';
            case 'CHEGOU': return 'border-green-500/30 bg-green-500/5 hover:bg-green-500/10';
            case 'CHAMADO': return 'border-blue-500/30 bg-blue-500/5 hover:bg-blue-500/10';
            case 'FINALIZADO': return 'border-white/5 bg-transparent opacity-50 hover:opacity-100 hover:bg-white/5';
            case 'CONFIRMADO': return 'border-white/10 bg-white/[0.02] hover:bg-white/[0.05]';
            default: return 'border-white/5 bg-transparent opacity-60';
        }
    };

    const getStatusIndicator = (status: string, hasConflict: boolean) => {
        if (hasConflict) return 'bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.5)]';
        switch (status) {
            case 'EM_ATENDIMENTO': return 'bg-cyan-500 shadow-[0_0_10px_rgba(34,211,238,0.5)]';
            case 'CHEGOU': return 'bg-green-500 shadow-[0_0_10px_rgba(34,197,94,0.5)]';
            case 'CHAMADO': return 'bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.5)]';
            case 'FINALIZADO': return 'bg-gray-500';
            case 'CONFIRMADO': return 'bg-white/20';
            default: return 'bg-transparent';
        }
    };

    const getStatusText = (status: string) => {
        switch (status) {
            case 'EM_ATENDIMENTO': return <div className="text-cyan-400 font-bold text-[9px] uppercase tracking-wider bg-cyan-500/10 px-3 py-1 rounded-bl-xl rounded-tr-xl whitespace-nowrap border-b border-l border-cyan-500/20">Na cadeira</div>;
            case 'CHEGOU': return <div className="text-green-400 font-bold text-[9px] uppercase tracking-wider bg-green-500/10 px-3 py-1 rounded-bl-xl rounded-tr-xl whitespace-nowrap border-b border-l border-green-500/20">Aguardando</div>;
            case 'CHAMADO': return <div className="text-blue-400 font-bold text-[9px] uppercase tracking-wider bg-blue-500/10 px-3 py-1 rounded-bl-xl rounded-tr-xl whitespace-nowrap border-b border-l border-blue-500/20">Chamado</div>;
            case 'FINALIZADO': return <div className="text-gray-400 font-bold text-[9px] uppercase tracking-wider bg-white/5 px-3 py-1 rounded-bl-xl rounded-tr-xl whitespace-nowrap border-b border-l border-white/10">Finalizado</div>;
            case 'CONFIRMADO': return <div className="text-gray-300 font-bold text-[9px] uppercase tracking-wider bg-white/[0.02] px-3 py-1 rounded-bl-xl rounded-tr-xl whitespace-nowrap border-b border-l border-white/5">Confirmado</div>;
            default: return <div className="text-gray-500 font-bold text-[9px] uppercase tracking-wider whitespace-nowrap px-3 py-1">{status}</div>;
        }
    };

    return (
        <div className="space-y-3">
            {agenda.map((appt, i) => (
                <motion.div
                    key={appt.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05 }}
                    className={`relative p-4 rounded-xl border backdrop-blur-sm transition-all hover:translate-x-1 group overflow-hidden flex items-center ${getStatusStyle(appt.status, appt.hasConflict)}`}
                >
                    {/* Faixa Lateral Indicator */}
                    <div className={`absolute left-0 top-0 bottom-0 w-1.5 transition-colors ${getStatusIndicator(appt.status, appt.hasConflict)}`} />

                    {/* Tag de Status Flutuante (Etiqueta no canto) */}
                    <div className="absolute top-0 right-0 flex flex-col items-end">
                        {getStatusText(appt.status)}
                    </div>

                    <div className="pl-2 flex flex-1 items-center gap-3 w-full mt-2">
                        
                        {/* Time Column */}
                        <div className="w-14 flex-shrink-0 text-center">
                            <span className="text-lg font-black text-white">{appt.time}</span>
                        </div>
                        
                        {/* Info Column */}
                        <div className="flex-1 min-w-0 flex flex-col justify-center">
                            <div className="flex items-center gap-2 mb-0.5">
                                <h4 className="text-base font-bold text-white truncate">{appt.customer.name}</h4>
                                {appt.delayMinutes > 0 && (
                                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-red-500/20 text-red-400 flex items-center gap-1 font-bold shrink-0">
                                        <Clock className="w-3 h-3" /> +{appt.delayMinutes}m
                                    </span>
                                )}
                                {appt.hasConflict && (
                                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-red-500 text-white flex items-center gap-1 font-bold shrink-0 shadow-[0_0_10px_rgba(239,68,68,0.4)]">
                                        <AlertCircle className="w-3 h-3" /> Conflito
                                    </span>
                                )}
                            </div>
                            <p className="text-xs text-gray-400 font-medium flex items-center gap-1.5">
                                <span className="text-cyan-400/80 truncate">{appt.service.name}</span>
                                <span className="w-1 h-1 rounded-full bg-white/20 shrink-0" />
                                <span className="shrink-0">{appt.service.durationMinutes} min</span>
                            </p>
                        </div>
                        
                        {/* Professional Column */}
                        <div className="w-auto flex-shrink-0 flex flex-col items-end text-right pr-2">
                            <span className="text-[9px] uppercase text-gray-500 font-bold mb-0.5">Profissional</span>
                            <span className="text-sm text-gray-200 font-bold truncate flex items-center justify-end gap-1.5 max-w-[100px]">
                                <User className="w-3.5 h-3.5 text-cyan-400/50" />
                                <span className="truncate">{appt.professionalName}</span>
                            </span>
                        </div>
                    </div>
                </motion.div>
            ))}
        </div>
    );
}
