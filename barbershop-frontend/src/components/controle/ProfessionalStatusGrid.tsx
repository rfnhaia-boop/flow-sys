'use client';

import type { OperationalProfessional } from '@/types/operational-domain';
import { motion } from 'framer-motion';
import { Clock, Scissors, Coffee, CheckCircle2, AlertTriangle } from 'lucide-react';

interface ProfessionalStatusGridProps {
    professionals: OperationalProfessional[];
}

export function ProfessionalStatusGrid({ professionals }: ProfessionalStatusGridProps) {
    
    const getStatusConfig = (status: string, hasDelay: boolean) => {
        if (hasDelay && status === 'OCUPADO') {
            return {
                bg: 'bg-red-500/[0.05] border-red-500/30',
                glow: 'group-hover:shadow-[0_0_25px_rgba(239,68,68,0.15)]',
                icon: AlertTriangle,
                iconColor: 'text-red-500',
                ring: 'ring-red-500/50 border-red-500 animate-pulse',
                labelColor: 'text-red-400 bg-red-500/10 border-red-500/20'
            };
        }
        switch (status) {
            case 'LIVRE': return {
                bg: 'bg-green-500/[0.03] border-green-500/20',
                glow: 'group-hover:shadow-[0_0_25px_rgba(34,197,94,0.15)]',
                icon: CheckCircle2,
                iconColor: 'text-green-500',
                ring: 'ring-green-500/30 border-green-500',
                labelColor: 'text-green-400 bg-green-500/10 border-green-500/20'
            };
            case 'OCUPADO': return {
                bg: 'bg-cyan-500/[0.03] border-cyan-500/20',
                glow: 'group-hover:shadow-[0_0_25px_rgba(6,182,212,0.15)]',
                icon: Scissors,
                iconColor: 'text-cyan-500',
                ring: 'ring-cyan-500/30 border-cyan-500 border-dashed',
                labelColor: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20'
            };
            case 'PAUSA': return {
                bg: 'bg-yellow-500/[0.03] border-yellow-500/20',
                glow: 'group-hover:shadow-[0_0_25px_rgba(234,179,8,0.15)]',
                icon: Coffee,
                iconColor: 'text-yellow-500',
                ring: 'ring-yellow-500/30 border-yellow-500 opacity-80',
                labelColor: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20'
            };
            default: return {
                bg: 'bg-gray-500/[0.03] border-gray-500/20',
                glow: 'group-hover:shadow-[0_0_25px_rgba(107,114,128,0.15)]',
                icon: Clock,
                iconColor: 'text-gray-500',
                ring: 'ring-gray-500/30 border-gray-500',
                labelColor: 'text-gray-400 bg-gray-500/10 border-gray-500/20'
            };
        }
    };

    return (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {professionals.map((prof, i) => {
                const config = getStatusConfig(prof.status, prof.accumulatedDelayMinutes > 0);
                const StatusIcon = config.icon;

                return (
                    <motion.div
                        key={prof.id}
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: i * 0.05 }}
                        whileHover={{ y: -4 }}
                        className={`group relative p-5 border rounded-3xl flex flex-col backdrop-blur-md transition-all duration-300 ${config.bg} ${config.glow} overflow-hidden`}
                    >
                        {/* Fundo Glow Translúcido */}
                        <div className="absolute top-0 right-0 -mt-6 -mr-6 w-24 h-24 bg-white/5 blur-2xl rounded-full pointer-events-none group-hover:scale-150 transition-transform duration-300" />

                        <div className="flex flex-col items-center mb-4 z-10">
                            {/* Avatar com Anel Animado */}
                            <div className={`relative w-14 h-14 rounded-full flex items-center justify-center font-black text-xl text-white bg-black/60 shadow-inner ring-4 ring-offset-2 ring-offset-black border-2 mb-3 ${config.ring}`}>
                                {prof.name.charAt(0)}
                                <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-black rounded-full flex items-center justify-center">
                                    <StatusIcon className={`w-3.5 h-3.5 ${config.iconColor}`} />
                                </div>
                            </div>
                            <span className="text-base font-bold text-white tracking-tight truncate w-full text-center">
                                {prof.name.split(' ')[0]}
                            </span>
                            <span className="text-xs text-gray-400 font-medium">Barbeiro</span>
                        </div>

                        {/* Status Label Centralizado */}
                        <div className="flex justify-center mb-4 z-10">
                            <span className={`inline-block text-[10px] px-3 py-1 rounded-lg font-black uppercase tracking-widest border ${config.labelColor}`}>
                                {prof.status}
                            </span>
                        </div>

                        {/* Informações Auxiliares (Rodapé do Card) */}
                        <div className="mt-auto flex flex-col gap-2 z-10 bg-black/40 rounded-xl p-3 border border-white/5 text-center w-full">
                            {prof.status === 'OCUPADO' && (
                                <>
                                    <div className="flex flex-col items-center justify-center gap-0.5">
                                        <span className="text-[9px] text-cyan-400/80 font-bold uppercase tracking-widest">Atendendo Agora</span>
                                        <span className="text-xs text-white font-black truncate max-w-full">
                                            {prof.currentCustomerId ? `Cliente ${prof.currentCustomerId.slice(0,4)}` : 'Cliente'}
                                        </span>
                                    </div>
                                    <div className="flex justify-between items-center w-full mt-1 pt-2 border-t border-white/5 px-1">
                                        <div className="flex flex-col items-start">
                                            <span className="text-[8px] text-gray-500 font-bold uppercase tracking-wider">Previsão</span>
                                            <span className="text-xs text-cyan-400 font-bold flex items-center gap-1">
                                                <Clock className="w-3 h-3" /> {prof.estimatedFreeTime || '--:--'}
                                            </span>
                                        </div>
                                        <div className="flex flex-col items-end">
                                            <span className="text-[8px] text-gray-500 font-bold uppercase tracking-wider">Próximo</span>
                                            <span className="text-xs text-gray-300 font-bold truncate max-w-[70px]">
                                                {prof.nextCustomerId ? `CLI-${prof.nextCustomerId.slice(0,4)}` : 'Nenhum'}
                                            </span>
                                        </div>
                                    </div>
                                </>
                            )}
                            
                            {prof.accumulatedDelayMinutes > 0 && (
                                <div className="flex flex-col items-center justify-center gap-0.5 pt-2 mt-1 border-t border-red-500/10 bg-red-500/5 rounded-lg">
                                    <span className="text-xs text-red-400 font-black flex items-center gap-1">
                                        <AlertTriangle className="w-3 h-3" /> {prof.accumulatedDelayMinutes} min de atraso
                                    </span>
                                </div>
                            )}

                            {prof.status === 'LIVRE' && (
                                <div className="flex flex-col items-center justify-center py-1">
                                    <span className="text-xs text-green-400 font-black flex items-center gap-1.5 mb-2">
                                        <CheckCircle2 className="w-3.5 h-3.5" /> Disponível
                                    </span>
                                    <span className="text-[10px] text-gray-400 font-medium border-t border-white/5 pt-2 w-full text-center">
                                        Próximo: {prof.nextCustomerId ? `CLI-${prof.nextCustomerId.slice(0,4)}` : 'Agenda Livre'}
                                    </span>
                                </div>
                            )}

                            {prof.status === 'PAUSA' && (
                                <div className="flex flex-col items-center justify-center py-1">
                                    <span className="text-xs text-yellow-400 font-black flex items-center gap-1.5 mb-2">
                                        <Coffee className="w-3.5 h-3.5" /> Recarregando
                                    </span>
                                    <span className="text-[10px] text-gray-400 font-medium border-t border-white/5 pt-2 w-full text-center">
                                        Retorna em breve
                                    </span>
                                </div>
                            )}
                        </div>
                    </motion.div>
                );
            })}
        </div>
    );
}