'use client';

import { motion, AnimatePresence, type Variants } from 'framer-motion';
import { X, DollarSign, Users, AlertTriangle, Check } from 'lucide-react';
import { useState } from 'react';
import type { OperationalJourneySummary } from '@/types/operationalJourney';

interface Props {
    isOpen: boolean;
    onClose: () => void;
    onConfirmEnd: (data: { countedCashAmount: number; closingJustification?: string }) => Promise<void>;
    summary: OperationalJourneySummary | null;
    isSubmitting?: boolean;
    errorMessage?: string | null;
}

export function EndOperationModal({ isOpen, onClose, onConfirmEnd, summary, isSubmitting = false, errorMessage }: Props) {
    const [saldoContado, setSaldoContado] = useState('');
    const [justificativa, setJustificativa] = useState('');

    const saldoEsperado = summary?.expectedCashAmount ?? 0;
    const diff = Number(saldoContado) - saldoEsperado;

    // Variáveis de animação para stagger
    const containerVariants = {
        hidden: { opacity: 0 },
        visible: {
            opacity: 1,
            transition: { staggerChildren: 0.1, delayChildren: 0.2 }
        }
    };

    const itemVariants: Variants = {
        hidden: { opacity: 0, y: 15 },
        visible: { opacity: 1, y: 0, transition: { type: 'spring', damping: 20 } }
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 z-[160] flex flex-col justify-center items-center bg-black/80 pointer-events-auto p-4 md:p-6 overflow-hidden"
                >
                    {/* Luz de fundo radial holográfica */}
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[120vw] md:w-[900px] h-[900px] bg-cyan-600/20 blur-[180px] rounded-full pointer-events-none" />

                    <motion.div
                        initial={{ y: '100%', opacity: 0, scale: 0.95 }}
                        animate={{ y: 0, opacity: 1, scale: 1 }}
                        exit={{ y: '100%', opacity: 0, scale: 0.95 }}
                        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                        className="relative z-10 w-full max-w-[700px] max-h-[90vh] flex flex-col gap-8"
                    >
                        <div className="flex justify-between items-center shrink-0">
                            <div>
                                <h2 className="text-3xl font-black text-white tracking-widest uppercase drop-shadow-md">Fechamento</h2>
                                <p className="text-cyan-200/60 font-medium mt-1 tracking-wide">Auditoria final do sistema</p>
                            </div>
                            <button onClick={onClose} className="p-3 bg-white/5 hover:bg-white/10 rounded-full transition-colors text-white border border-white/10 hover:border-white/30 backdrop-blur-md shadow-[0_0_15px_rgba(255,255,255,0.05)]">
                                <X className="w-6 h-6" />
                            </button>
                        </div>

                        <div className="overflow-y-auto overflow-x-hidden pr-2 flex flex-col gap-10">
                            <motion.div variants={containerVariants} initial="hidden" animate="visible" className="space-y-10">

                                {/* Resumo Operacional Fluido */}
                                <motion.section variants={itemVariants}>
                                    <h3 className="text-[10px] font-black text-cyan-500 tracking-[0.2em] uppercase mb-4 flex items-center gap-2">
                                        <Users className="w-3.5 h-3.5" /> Métricas de Atendimento
                                    </h3>
                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                        <div className="flex flex-col border-l-2 border-green-500 pl-4">
                                            <p className="text-[10px] text-green-500/80 font-bold uppercase tracking-widest">Concluídos</p>
                                            <p className="text-3xl font-black text-green-400 mt-1">{summary?.completedAppointments ?? 0}</p>
                                        </div>
                                        <div className="flex flex-col border-l-2 border-red-500 pl-4">
                                            <p className="text-[10px] text-red-500/80 font-bold uppercase tracking-widest">Cancelados</p>
                                            <p className="text-3xl font-black text-red-400 mt-1">{summary?.cancelledAppointments ?? 0}</p>
                                        </div>
                                        <div className="flex flex-col border-l-2 border-orange-500 pl-4">
                                            <p className="text-[10px] text-orange-500/80 font-bold uppercase tracking-widest">No-Shows</p>
                                            <p className="text-3xl font-black text-orange-400 mt-1">{summary?.noShowAppointments ?? 0}</p>
                                        </div>
                                        <div className="flex flex-col border-l-2 border-cyan-500 pl-4">
                                            <p className="text-[10px] text-cyan-500/80 font-bold uppercase tracking-widest">Walk-ins</p>
                                            <p className="text-3xl font-black text-cyan-400 mt-1">{summary?.walkInAppointments ?? 0}</p>
                                        </div>
                                    </div>
                                </motion.section>

                                {/* Resumo Financeiro Elevado */}
                                <motion.section variants={itemVariants}>
                                    <h3 className="text-[10px] font-black text-cyan-500 tracking-[0.2em] uppercase mb-4 flex items-center gap-2">
                                        <DollarSign className="w-3.5 h-3.5" /> Balanço Financeiro
                                    </h3>
                                    <div className="bg-white/[0.03] backdrop-blur-md rounded-3xl p-6 space-y-4 shadow-inner border border-white/5">
                                        <div className="flex justify-between items-center pb-3 border-b border-white/5">
                                            <span className="text-sm font-medium text-gray-400">Caixa Inicial</span>
                                            <span className="text-base font-bold text-white">R$ {(summary?.openingCashAmount ?? 0).toFixed(2)}</span>
                                        </div>
                                        <div className="flex justify-between items-center pb-3 border-b border-white/5">
                                            <span className="text-sm font-medium text-gray-400">Entradas (Dinheiro)</span>
                                            <span className="text-base font-bold text-green-400 tracking-wide">+ R$ {(summary?.totalEntries ?? 0).toFixed(2)}</span>
                                        </div>
                                        <div className="flex justify-between items-center pb-4 border-b border-white/5">
                                            <span className="text-sm font-medium text-gray-400">Saídas / Sangrias</span>
                                            <span className="text-base font-bold text-red-400 tracking-wide">- R$ {(summary?.totalWithdrawals ?? 0).toFixed(2)}</span>
                                        </div>
                                        <div className="flex justify-between items-end pt-2">
                                            <span className="text-xs text-cyan-400 font-black tracking-widest uppercase pb-1">Saldo Esperado Gaveta</span>
                                            <span className="text-4xl font-black text-cyan-400 drop-shadow-[0_0_15px_rgba(34,211,238,0.5)]">R$ {saldoEsperado.toFixed(2)}</span>
                                        </div>
                                    </div>
                                </motion.section>

                                {/* Conferência de Caixa (Sem bordas duras) */}
                                <motion.section variants={itemVariants} className="pt-4 relative group">
                                    <label className="text-[10px] text-cyan-500 font-black uppercase tracking-[0.2em] absolute -top-1 left-0 transition-colors">Saldo Contado (Gaveta)</label>
                                    <div className="relative">
                                        <span className="absolute left-0 top-1/2 -translate-y-1/2 text-white/50 font-bold text-2xl">R$</span>
                                        <input
                                            type="number"
                                            value={saldoContado}
                                            onChange={e => setSaldoContado(e.target.value)}
                                            className="w-full bg-transparent border-b-2 border-white/20 rounded-none pl-12 pr-0 py-3 text-white font-black text-4xl focus:outline-none focus:border-cyan-400 transition-all placeholder:text-white/10"
                                            placeholder="0.00"
                                        />
                                    </div>

                                    <AnimatePresence>
                                        {saldoContado && Math.abs(diff) > 0.01 && (
                                            <motion.div
                                                initial={{ opacity: 0, height: 0, y: 10 }}
                                                animate={{ opacity: 1, height: 'auto', y: 0 }}
                                                exit={{ opacity: 0, height: 0, y: 10 }}
                                                className="mt-6 space-y-4 overflow-hidden"
                                            >
                                                <div className={`p-4 rounded-2xl flex items-start gap-4 shadow-lg backdrop-blur-md ${diff > 0 ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'}`}>
                                                    <AlertTriangle className="w-6 h-6 mt-1 shrink-0 drop-shadow-md" />
                                                    <div>
                                                        <span className="uppercase text-[10px] font-black tracking-widest opacity-80 block mb-1">
                                                            ALERTA DE {diff > 0 ? 'SOBRA' : 'QUEBRA'}
                                                        </span>
                                                        <strong className="text-3xl font-black block">R$ {Math.abs(diff).toFixed(2)}</strong>
                                                    </div>
                                                </div>
                                                <textarea
                                                    value={justificativa}
                                                    onChange={e => setJustificativa(e.target.value)}
                                                    className="w-full bg-white/5 border border-white/10 hover:border-white/20 rounded-2xl px-5 py-4 text-white focus:outline-none focus:border-cyan-400/50 focus:bg-cyan-900/10 transition-all h-24 resize-none placeholder:text-white/20 text-sm shadow-inner"
                                                    placeholder="Motivo da diferença de caixa..."
                                                />
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </motion.section>
                            </motion.div>
                        </div>

                        <div className="shrink-0 pt-4 flex gap-4 w-full">
                            <motion.button
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.98 }}
                                onClick={() => void onConfirmEnd({ countedCashAmount: Number(saldoContado), closingJustification: justificativa || undefined })}
                                disabled={isSubmitting || !saldoContado || (Math.abs(diff) > 0.01 && !justificativa)}
                                className="w-full py-5 font-black text-cyan-950 bg-cyan-400 hover:bg-cyan-300 disabled:opacity-30 disabled:hover:bg-cyan-400 rounded-full transition-all flex items-center justify-center gap-3 shadow-[0_0_40px_rgba(34,211,238,0.4)] disabled:shadow-none text-lg tracking-wide"
                            >
                                <Check className="w-6 h-6" /> {isSubmitting ? 'ENCERRANDO...' : 'CONFIRMAR E BLOQUEAR SISTEMA'}
                            </motion.button>
                            {errorMessage && <p className="w-full text-center text-sm text-red-300">{errorMessage}</p>}
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
