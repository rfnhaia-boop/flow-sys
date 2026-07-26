'use client';

import type { OperationalQueueItem } from '@/types/operational-domain';
import { UserPlus, X, User, BellRing } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useState } from 'react';

interface WaitingQueueTableProps {
    queue: OperationalQueueItem[];
}

export function WaitingQueueTable({ queue }: WaitingQueueTableProps) {
    const [calledItems, setCalledItems] = useState<Set<string>>(new Set());
    const [callingItemId, setCallingItemId] = useState<string | null>(null);

    const activeQueue = queue.filter(item => !calledItems.has(item.id));

    if (activeQueue.length === 0) {
        return (
            <div className="p-8 text-center text-gray-500 text-sm font-medium">
                Nenhum cliente na fila de espera.
            </div>
        );
    }

    const handleCall = (id: string) => {
        setCallingItemId(id);
        setTimeout(() => {
            setCalledItems(prev => {
                const newSet = new Set(prev);
                newSet.add(id);
                return newSet;
            });
            setCallingItemId(null);
        }, 2000);
    };

    const handleCancel = (id: string) => {
        setCalledItems(prev => {
            const newSet = new Set(prev);
            newSet.add(id);
            return newSet;
        });
    };

    return (
        <div className="flex flex-col gap-3 p-4">
            <AnimatePresence>
                {activeQueue.map((item, index) => {
                    const isCalling = callingItemId === item.id;
                    return (
                        <motion.div 
                            key={item.id}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, scale: 0.95, x: 20 }}
                            transition={{ delay: index * 0.05, duration: 0.3 }}
                            whileHover={{ scale: isCalling ? 1 : 1.01 }}
                            className={`group relative flex items-center p-3 rounded-2xl border transition-all duration-300 overflow-hidden ${
                                isCalling 
                                ? 'bg-cyan-900/20 border-cyan-500/50 shadow-[0_0_30px_rgba(34,211,238,0.2)]' 
                                : 'bg-white/[0.02] border-white/5 hover:bg-white/[0.05] hover:border-white/10'
                            }`}
                        >
                        {/* Faixa Indicadora */}
                        <div className={`absolute left-0 top-0 bottom-0 w-1 ${
                            item.waitingTimeMinutes >= 30 ? 'bg-red-500' :
                            item.waitingTimeMinutes >= 15 ? 'bg-yellow-500' :
                            item.isPriority ? 'bg-orange-500' : 'bg-green-500'
                        }`} />

                        <div className="flex items-center gap-3 pl-2 flex-1">
                            {/* Posição Minimalista */}
                            <span className="text-xs font-bold text-white/20 w-4 text-right">{item.position}º</span>
                            
                            {/* Tempo Priorizado (Pílula) */}
                            <div className={`flex flex-col items-center justify-center w-11 h-11 rounded-xl border ${
                                item.waitingTimeMinutes >= 30 ? 'bg-red-500/20 border-red-500/30 text-red-400 shadow-[0_0_15px_rgba(239,68,68,0.2)]' :
                                item.waitingTimeMinutes >= 15 ? 'bg-yellow-500/20 border-yellow-500/30 text-yellow-400' :
                                'bg-green-500/20 border-green-500/30 text-green-400'
                            }`}>
                                <span className="text-lg font-black leading-none">{item.waitingTimeMinutes}</span>
                                <span className="text-[8px] font-bold uppercase tracking-wider opacity-80 mt-0.5">min</span>
                            </div>

                            {/* Nome e Serviço */}
                            <div className="flex-1 min-w-0 flex flex-col justify-center ml-2">
                                <div className="flex items-center gap-2 mb-0.5">
                                    <h4 className="text-sm font-bold text-white truncate">{item.customer.name}</h4>
                                    {item.origin === 'AGENDADO' && (
                                        <span className="text-[8px] px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-400 font-bold uppercase tracking-wider border border-blue-500/20">Agendado</span>
                                    )}
                                </div>
                                <div className="flex items-center gap-3 text-xs text-gray-400 font-medium">
                                    <span className="truncate">{item.service.name}</span>
                                    {item.preferredProfessionalId && (
                                        <span className="flex items-center gap-1 text-cyan-400/80 shrink-0">
                                            <User className="w-3 h-3" />
                                            Carlos M.
                                        </span>
                                    )}
                                </div>
                            </div>
                            
                            {/* Hora de Chegada Discreta */}
                            <div className="text-right pr-4 hidden sm:block">
                                <p className="text-[10px] text-gray-500 font-bold uppercase mb-0.5">Chegada</p>
                                <p className="text-sm font-bold text-gray-300">{item.arrivalTime}</p>
                            </div>
                        </div>

                        {/* Ações Rápidas (Integração Orgânica) */}
                        <div className={`absolute inset-y-0 right-0 flex items-center justify-end pr-4 pl-24 bg-gradient-to-l from-black via-black/80 to-transparent transition-opacity duration-300 ${isCalling ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto'}`}>
                            {isCalling ? (
                                <div className="flex items-center gap-2 text-cyan-400 font-black px-5 py-2.5 bg-cyan-500/10 rounded-full border border-cyan-500/30 shadow-[0_0_20px_rgba(34,211,238,0.3)]">
                                    <BellRing className="w-4 h-4 animate-bounce" /> CHAMANDO...
                                </div>
                            ) : (
                                <div className="flex items-center gap-3">
                                    <motion.button 
                                        whileHover={{ scale: 1.05 }}
                                        whileTap={{ scale: 0.95 }}
                                        onClick={() => handleCall(item.id)}
                                        className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-cyan-500 to-cyan-400 text-black rounded-full transition-all text-sm font-black shadow-[0_0_20px_rgba(34,211,238,0.4)]" 
                                        title="Chamar Cliente"
                                    >
                                        <UserPlus className="w-4 h-4" /> CHAMAR
                                    </motion.button>
                                    <motion.button 
                                        whileHover={{ scale: 1.1 }}
                                        whileTap={{ scale: 0.9 }}
                                        onClick={() => handleCancel(item.id)}
                                        className="p-2.5 bg-white/5 hover:bg-red-500/20 text-gray-400 hover:text-red-400 rounded-full transition-colors backdrop-blur-sm border border-white/10 hover:border-red-500/30" 
                                        title="Cancelar"
                                    >
                                        <X className="w-4 h-4" />
                                    </motion.button>
                                </div>
                            )}
                        </div>
                    </motion.div>
                );
            })}
            </AnimatePresence>
        </div>
    );
}