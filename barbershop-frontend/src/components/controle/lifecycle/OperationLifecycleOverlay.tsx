'use client';

import { motion, AnimatePresence, type Variants } from 'framer-motion';
import { Lock, Play, LogOut, CheckCircle } from 'lucide-react';
import { useState } from 'react';
import type { ClosedOperationalJourney } from '@/types/operationalJourney';

interface Props {
    status: 'CLOSED' | 'ENDED';
    onStart: (caixa: number, obs: string) => Promise<void>;
    onAcknowledgeEnded: () => void;
    isSubmitting?: boolean;
    errorMessage?: string | null;
    endedJourney?: ClosedOperationalJourney | null;
    operatorName?: string;
}

export function OperationLifecycleOverlay({ status, onStart, onAcknowledgeEnded, isSubmitting = false, errorMessage, endedJourney, operatorName = 'Usuário autenticado' }: Props) {
    const [caixaInicial, setCaixaInicial] = useState('0');
    const [observacao, setObservacao] = useState('');

    const isClosed = status === 'CLOSED';

    // Animações para não usar blur excessivo e sim um fundo escurecido
    const overlayVariants = {
        hidden: { opacity: 0, backdropFilter: 'blur(0px) grayscale(0%)' },
        visible: { opacity: 1, backdropFilter: 'blur(4px) grayscale(50%)' },
        exit: { opacity: 0, backdropFilter: 'blur(0px) grayscale(0%)' }
    };

    // Variáveis de animação para stagger
    const containerVariants: Variants = {
        hidden: { opacity: 0 },
        visible: {
            opacity: 1,
            transition: { staggerChildren: 0.15, delayChildren: 0.3 }
        }
    };

    const itemVariants: Variants = {
        hidden: { opacity: 0, y: 20 },
        visible: { opacity: 1, y: 0, transition: { type: 'spring', damping: 20, stiffness: 100 } }
    };

    return (
        <AnimatePresence>
            <motion.div
                key="lifecycle-overlay"
                variants={overlayVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
                transition={{ duration: 0.7 }}
                className="fixed inset-0 z-[100] flex flex-col justify-end md:justify-center items-center bg-black/80 pointer-events-auto overflow-hidden"
            >
                {/* Luz de fundo radial intensa (Saindo da caixa) */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[100vw] md:w-[800px] h-[800px] bg-cyan-500/20 blur-[150px] rounded-full pointer-events-none" />
                <div className="absolute bottom-0 left-0 w-full h-[300px] bg-gradient-to-t from-cyan-900/30 to-transparent pointer-events-none" />

                {isClosed ? (
                    <motion.div
                        initial={{ y: '100%', opacity: 0, scale: 0.95 }}
                        animate={{ y: 0, opacity: 1, scale: 1 }}
                        exit={{ y: '100%', opacity: 0, scale: 0.95 }}
                        transition={{ type: 'spring', damping: 25, stiffness: 200, delay: 0.1 }}
                        className="relative z-10 w-full md:w-[500px] p-6 pb-12 md:pb-8 flex flex-col gap-10 max-h-[90vh] overflow-y-auto overflow-x-hidden"
                    >
                        <div className="flex flex-col items-center text-center gap-4">
                            <div className="relative w-20 h-20 flex items-center justify-center shrink-0">
                                <div className="absolute inset-0 bg-cyan-400/20 rounded-full animate-ping opacity-70" />
                                <div className="absolute inset-2 rounded-full bg-cyan-500/30 blur-md" />
                                <div className="absolute inset-0 rounded-full border border-cyan-400/50 shadow-[0_0_30px_rgba(34,211,238,0.5)] backdrop-blur-xl flex items-center justify-center bg-gradient-to-br from-white/10 to-transparent">
                                    <Lock className="w-8 h-8 text-cyan-300 drop-shadow-[0_0_10px_rgba(34,211,238,0.8)] relative z-10" />
                                </div>
                            </div>
                            <div>
                                <h2 className="text-3xl font-black text-white tracking-widest uppercase drop-shadow-md">Sistema Bloqueado</h2>
                                <p className="text-cyan-200/60 font-medium mt-1">É necessário iniciar a operação para acessar a central</p>
                            </div>
                        </div>

                        <motion.div
                            variants={containerVariants}
                            initial="hidden"
                            animate="visible"
                            className="space-y-8 w-full max-w-sm mx-auto"
                        >
                            <motion.div variants={itemVariants} className="flex justify-between items-end border-b border-white/10 pb-3">
                                <div>
                                    <p className="text-[10px] text-cyan-500 font-black uppercase tracking-[0.2em] mb-1">Responsável</p>
                                    <p className="text-lg text-white font-medium flex items-center gap-2">
                                        {operatorName} <span className="text-[9px] bg-cyan-500/20 border border-cyan-500/30 px-2 py-0.5 rounded-full text-cyan-300 font-bold tracking-widest">OPERADOR</span>
                                    </p>
                                </div>
                                <div className="text-right">
                                    <p className="text-xl text-white font-light font-mono tracking-tight">{new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</p>
                                </div>
                            </motion.div>

                            <motion.div variants={itemVariants} className="relative group">
                                <label className="text-[10px] text-cyan-500 font-black uppercase tracking-[0.2em] absolute -top-5 left-0 transition-colors">Caixa Inicial (R$)</label>
                                <input
                                    type="number"
                                    value={caixaInicial}
                                    onChange={e => setCaixaInicial(e.target.value)}
                                    className="w-full bg-transparent border-b-2 border-white/20 rounded-none px-0 py-2 text-white font-black text-4xl focus:outline-none focus:border-cyan-400 transition-all placeholder:text-white/10"
                                    placeholder="0,00"
                                />
                            </motion.div>

                            <motion.div variants={itemVariants} className="relative group pt-4">
                                <label className="text-[10px] text-gray-500 group-focus-within:text-cyan-500 font-black uppercase tracking-[0.2em] absolute top-0 left-0 transition-colors">Observação Opcional</label>
                                <textarea
                                    value={observacao}
                                    onChange={e => setObservacao(e.target.value)}
                                    className="w-full bg-white/5 border border-white/10 hover:border-white/20 rounded-2xl px-5 py-4 text-white focus:outline-none focus:border-cyan-400/50 focus:bg-cyan-900/10 transition-all h-24 resize-none placeholder:text-white/20 text-sm mt-3 shadow-inner"
                                    placeholder="Feriado municipal, equipe reduzida..."
                                />
                            </motion.div>
                        </motion.div>

                        <motion.button
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: 0.8, type: 'spring' }}
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            onClick={() => void onStart(Number(caixaInicial) || 0, observacao)}
                            disabled={isSubmitting}
                            className="w-full max-w-sm mx-auto bg-cyan-400 text-cyan-950 font-black py-4 rounded-full shadow-[0_0_40px_rgba(34,211,238,0.5)] hover:shadow-[0_0_60px_rgba(34,211,238,0.8)] transition-all flex items-center justify-center gap-3 mt-4 disabled:opacity-50"
                        >
                            <Play className="w-5 h-5 fill-current" /> {isSubmitting ? 'INICIANDO...' : 'DESTRAVAR SISTEMA'}
                        </motion.button>
                        {errorMessage && <p className="max-w-sm mx-auto text-center text-sm text-red-300">{errorMessage}</p>}
                    </motion.div>
                ) : (
                    <motion.div
                        initial={{ y: '100%' }}
                        animate={{ y: 0 }}
                        exit={{ y: '100%', opacity: 0 }}
                        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                        className="bg-[#111] border border-white/10 rounded-t-3xl md:rounded-3xl w-full md:w-[480px] p-6 pb-10 md:pb-6 shadow-2xl flex flex-col gap-6 max-h-[90vh] overflow-y-auto items-center text-center"
                    >
                        <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center mb-2">
                            <CheckCircle className="w-8 h-8 text-green-400" />
                        </div>

                        <div>
                            <h2 className="text-2xl font-bold text-white">Jornada Concluída</h2>
                            <p className="text-gray-400 mt-1">O sistema está bloqueado até a próxima abertura.</p>
                        </div>

                        <div className="w-full bg-white/5 border border-white/10 p-5 rounded-2xl flex flex-col gap-4 mt-2">
                            <div className="flex justify-between items-center border-b border-white/5 pb-3">
                                <span className="text-sm text-gray-400">Total Recebido</span>
                                <span className="text-lg font-black text-green-400">R$ {(endedJourney?.countedCashAmount ?? 0).toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="text-sm text-gray-400">Atendimentos</span>
                                <span className="text-md font-bold text-white">Diferença: R$ {(endedJourney?.cashDifference ?? 0).toFixed(2)}</span>
                            </div>
                        </div>

                        <button
                            onClick={onAcknowledgeEnded}
                            className="w-full bg-white/10 hover:bg-white/20 text-white font-bold py-4 rounded-xl transition-all flex items-center justify-center gap-2 mt-2"
                        >
                            <LogOut className="w-5 h-5" /> FECHAR
                        </button>
                    </motion.div>
                )}
            </motion.div>
        </AnimatePresence>
    );
}
