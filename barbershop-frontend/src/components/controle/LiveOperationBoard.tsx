'use client';

import type { OperationalAttendance } from '@/types/operational-domain';
import { Clock, Play, Pause, CheckSquare, Plus, AlertCircle, Scissors } from 'lucide-react';
import { motion } from 'framer-motion';

interface LiveOperationBoardProps {
    operations: OperationalAttendance[];
    onComplete?: (id: string) => Promise<void>;
    onAddService?: () => void;
    pendingAppointmentId?: string | null;
    canComplete?: boolean;
}

export function LiveOperationBoard({ operations, onComplete, onAddService, pendingAppointmentId, canComplete = false }: LiveOperationBoardProps) {
    if (operations.length === 0) {
        return (
            <div className="flex-1 border border-white/5 bg-white/[0.01] rounded-3xl flex flex-col items-center justify-center text-center text-gray-500 h-64">
                <Scissors className="w-8 h-8 text-white/10 mb-3" />
                <p className="font-medium">Nenhuma cadeira ativa no momento.</p>
            </div>
        );
    }

    const isSingle = operations.length === 1;

    return (
        <div className={isSingle ? 'flex justify-center' : 'grid grid-cols-1 lg:grid-cols-2 gap-6'}>
            {operations.map((op, i) => {
                const isCritical = op.delayIndicator === 'CRITICAL';
                const isDelayed = op.delayIndicator === 'DELAYED';
                
                // Progress could go over 100 if delayed
                const progress = Math.min(100, Math.round((op.elapsedMinutes / op.estimatedTotalMinutes) * 100));
                const overtime = op.elapsedMinutes - op.estimatedTotalMinutes;
                const remaining = op.estimatedTotalMinutes - op.elapsedMinutes;

                return (
                    <motion.div
                        key={op.id}
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        whileHover={{ y: -2 }}
                        transition={{ delay: i * 0.1, duration: 0.3 }}
                        className={`relative p-6 rounded-3xl bg-[#0a0a0a]/50 backdrop-blur-2xl border flex flex-col overflow-hidden transition-all duration-300 ${
                            isSingle ? 'w-full max-w-md' : ''
                        } ${
                            isCritical ? 'border-red-500/40 shadow-[0_8px_32px_rgba(239,68,68,0.15)]' :
                            isDelayed ? 'border-yellow-500/30 shadow-[0_8px_32px_rgba(234,179,8,0.1)]' :
                            'border-white/5 hover:border-white/10 hover:shadow-[0_8px_32px_rgba(255,255,255,0.02)]'
                        }`}
                    >
                        {/* Background glowing orb */}
                        <div className={`absolute -top-20 -right-20 w-48 h-48 rounded-full blur-[70px] pointer-events-none transition-all duration-300 transform-gpu ${
                            isCritical ? 'bg-red-500/40 animate-pulse' :
                            isDelayed ? 'bg-yellow-500/30' : 'bg-cyan-500/20'
                        }`} />

                        {/* Cabecalho: Foco no Profissional */}
                        <div className="flex justify-between items-start mb-6 z-10">
                            <div className="flex items-center gap-4">
                                <div className="relative">
                                    <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 text-white flex items-center justify-center font-black text-2xl shadow-inner">
                                        {op.professional.name.charAt(0)}
                                    </div>
                                    <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-green-500 rounded-full border-2 border-[#0a0a0a]" />
                                </div>
                                <div>
                                    <h3 className="text-xl md:text-2xl font-bold text-white tracking-tight leading-tight">{op.professional.name}</h3>
                                    <p className="text-xs md:text-sm text-gray-400 font-medium">
                                        Atendendo <span className="text-white font-bold">{op.customer.name}</span>
                                    </p>
                                </div>
                            </div>
                            <div className="text-right flex flex-col items-end gap-2">
                                <span className={`inline-flex items-center gap-1.5 px-2 md:px-3 py-1 md:py-1.5 rounded-xl text-[9px] md:text-[10px] font-bold tracking-wider uppercase border ${
                                    op.status === 'EM_ANDAMENTO' ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20' : 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20'
                                }`}>
                                    {op.status === 'EM_ANDAMENTO' ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                                    <span className="hidden md:inline">{op.status.replace('_', ' ')}</span>
                                </span>
                            </div>
                        </div>

                        {/* Servico */}
                        <div className="mb-6 z-10 bg-white/[0.02] border border-white/5 rounded-xl p-3">
                            <p className="text-[10px] md:text-xs text-gray-500 font-bold uppercase tracking-wider mb-0.5">Serviço Atual</p>
                            <p className="text-sm md:text-base text-gray-200 font-medium">{op.service.name}</p>
                        </div>

                        {/* Tempo e Progressão (Acionável) */}
                        <div className="mb-8 z-10">
                            <div className="flex items-center justify-between mb-3">
                                <p className={`text-xs md:text-sm font-bold flex items-center gap-1.5 md:gap-2 ${
                                    isCritical ? 'text-red-400' :
                                    isDelayed ? 'text-yellow-400' : 'text-green-400'
                                }`}>
                                    {isCritical || isDelayed ? <AlertCircle className="w-4 h-4 shrink-0" /> : <Clock className="w-4 h-4 shrink-0" />}
                                    {isCritical ? <span className="truncate">Crítico: {overtime}m <span className="hidden md:inline">acima do previsto</span></span> :
                                     isDelayed ? <span className="truncate">Atenção: {overtime}m <span className="hidden md:inline">acima do previsto</span></span> :
                                     remaining === 0 ? <span className="truncate">Tempo esgotado</span> :
                                     <span className="truncate">Dentro do previsto <span className="hidden md:inline">(faltam ~{remaining}m)</span></span>}
                                </p>
                            </div>
                            
                            {/* Progress Bar (Main element) */}
                            <div className="relative h-4 bg-black/60 rounded-full overflow-hidden border border-white/10 shadow-inner">
                                <motion.div 
                                    className={`absolute top-0 left-0 h-full rounded-full ${
                                        isCritical ? 'bg-gradient-to-r from-red-600 to-red-400' :
                                        isDelayed ? 'bg-gradient-to-r from-yellow-500 to-yellow-400' :
                                        'bg-gradient-to-r from-cyan-500 to-cyan-400'
                                    }`}
                                    initial={{ width: 0 }}
                                    animate={{ width: `${progress}%` }}
                                    transition={{ duration: 0.8, ease: "easeOut" }}
                                />
                            </div>
                            
                            {/* Consequencia Operacional */}
                            {isCritical && (
                                <p className="text-[10px] md:text-[11px] text-red-500/80 font-bold mt-2 uppercase tracking-wide">
                                    Impacto iminente no próximo cliente.
                                </p>
                            )}
                        </div>

                        {/* Acoes */}
                        <div className="mt-auto grid grid-cols-2 gap-3 z-10">
                            <button onClick={onAddService} className="flex items-center justify-center gap-2 px-3 md:px-4 py-2.5 md:py-3 bg-white/5 hover:bg-white/10 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20 text-white rounded-xl transition-all text-xs md:text-sm font-bold border border-white/5">
                                <Plus className="w-3.5 h-3.5 md:w-4 md:h-4 text-gray-400" />
                                <span className="truncate">Add Serviço</span>
                            </button>
                            <button onClick={() => void onComplete?.(op.id)} disabled={!canComplete || pendingAppointmentId === op.id} className="flex items-center justify-center gap-2 px-3 md:px-4 py-2.5 md:py-3 bg-cyan-500/90 hover:bg-cyan-400 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 text-black rounded-xl transition-all text-xs md:text-sm font-bold shadow-[0_0_15px_rgba(6,182,212,0.3)] disabled:cursor-not-allowed disabled:opacity-40">
                                <CheckSquare className="w-3.5 h-3.5 md:w-4 md:h-4" />
                                <span className="truncate">{pendingAppointmentId === op.id ? 'FINALIZANDO...' : 'FINALIZAR'}</span>
                            </button>
                        </div>
                    </motion.div>
                );
            })}
        </div>
    );
}
