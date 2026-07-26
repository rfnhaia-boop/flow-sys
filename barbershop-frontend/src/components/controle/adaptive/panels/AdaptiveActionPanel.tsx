'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { X, Check, CalendarPlus, UserPlus, PlayCircle, Tag, Ban, Coffee } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface Props {
    isOpen: boolean;
    actionId: string | null;
    onClose: () => void;
    onAction: (actionId: string) => void;
}

export function AdaptiveActionPanel({ isOpen, actionId, onClose, onAction }: Props) {
    const panelRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (isOpen) {
            panelRef.current?.focus();
            const handleKeyDown = (e: KeyboardEvent) => {
                if (e.key === 'Escape') onClose();
            };
            window.addEventListener('keydown', handleKeyDown);
            return () => window.removeEventListener('keydown', handleKeyDown);
        }
    }, [isOpen, onClose]);

    const [currentAction, setCurrentAction] = useState<string | null>(actionId);

    useEffect(() => {
        setCurrentAction(actionId);
    }, [actionId, isOpen]);

    const getActionDetails = (id: string | null) => {
        switch (id) {
            case 'agendar': return { title: 'Novo Agendamento', desc: 'Reserve um horário futuro na agenda.' };
            case 'fila': return { title: 'Add Cliente Fila', desc: 'Registre a chegada de um novo cliente no balcão.' };
            case 'iniciar': return { title: 'Iniciar Atendimento', desc: 'Associe um profissional livre a um cliente da fila.' };
            case 'venda': return { title: 'Venda Rápida', desc: 'Realize uma venda de produto avulsa no caixa.' };
            case 'bloquear': return { title: 'Bloquear Horário', desc: 'Bloqueie a agenda para um profissional específico.' };
            case 'pausa': return { title: 'Pausa Profissional', desc: 'Registre a pausa ou intervalo de um profissional.' };
            default: return { title: 'Ações Rápidas', desc: 'Selecione a operação que deseja realizar.' };
        }
    };

    const details = getActionDetails(currentAction);

    const actions = [
        { id: 'agendar', icon: CalendarPlus, label: 'Novo Agendamento', color: 'text-blue-400 bg-blue-500/10 border-blue-500/20 shadow-[0_0_15px_rgba(59,130,246,0.15)]' },
        { id: 'fila', icon: UserPlus, label: 'Add Cliente Fila', color: 'text-green-400 bg-green-500/10 border-green-500/20 shadow-[0_0_15px_rgba(34,197,94,0.15)]' },
        { id: 'iniciar', icon: PlayCircle, label: 'Iniciar Atendimento', color: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20 shadow-[0_0_15px_rgba(6,182,212,0.15)]' },
        { id: 'venda', icon: Tag, label: 'Venda Rápida', color: 'text-purple-400 bg-purple-500/10 border-purple-500/20 shadow-[0_0_15px_rgba(168,85,247,0.15)]' },
        { id: 'bloquear', icon: Ban, label: 'Bloquear Horário', color: 'text-red-400 bg-red-500/10 border-red-500/20 shadow-[0_0_15px_rgba(239,68,68,0.15)]' },
        { id: 'pausa', icon: Coffee, label: 'Pausa Profissional', color: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20 shadow-[0_0_15px_rgba(234,179,8,0.15)]' },
    ];

    return (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    key="action-panel"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.4 }}
                    className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/80 backdrop-blur-md p-0 md:p-4 overflow-hidden"
                    onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
                >
                    {/* Iluminação Holográfica Ambiental */}
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[100vw] md:w-[800px] h-[800px] bg-cyan-600/10 blur-[150px] rounded-full pointer-events-none" />

                    <motion.div 
                        initial={{ opacity: 0, scale: 0.95, y: 30 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 30 }}
                        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                        className="bg-[#050505]/70 backdrop-blur-3xl border border-white/5 rounded-t-[2rem] md:rounded-[2rem] w-full md:w-[800px] max-h-[90vh] overflow-y-auto shadow-[0_20px_60px_rgba(0,0,0,0.8)] focus:outline-none flex flex-col relative z-10"
                        tabIndex={-1}
                        ref={panelRef}
                        aria-label={details.title}
                    >
                        <div className="p-8 pb-4 flex justify-between items-start relative z-10">
                            <div>
                                <h2 className="text-3xl font-black text-white tracking-widest uppercase drop-shadow-md">{details.title}</h2>
                                <p className="text-sm text-cyan-400/80 font-bold tracking-wider mt-1">{details.desc}</p>
                            </div>
                            <button 
                                onClick={onClose} 
                                className="p-3 bg-white/5 hover:bg-white/10 rounded-full transition-all text-white hover:scale-105 active:scale-95 border border-white/10 shadow-[0_0_15px_rgba(255,255,255,0.05)] backdrop-blur-md"
                                aria-label="Fechar painel"
                            >
                                <X className="w-6 h-6" />
                            </button>
                        </div>
                        
                        <div className="p-8 pt-4">
                            {!currentAction ? (
                                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                                    {actions.map((action) => {
                                        const Icon = action.icon;
                                        return (
                                            <motion.button
                                                key={action.id}
                                                whileHover={{ scale: 1.02, y: -2 }}
                                                whileTap={{ scale: 0.98 }}
                                                onClick={() => onAction(action.id)}
                                                className={`group relative overflow-hidden flex flex-col items-center justify-center p-6 rounded-3xl border border-white/5 bg-white/[0.02] hover:bg-white/[0.05] transition-all duration-300`}
                                            >
                                                <div className={`w-14 h-14 rounded-full flex items-center justify-center mb-4 transition-transform group-hover:scale-110 border ${action.color}`}>
                                                    <Icon className="w-6 h-6" />
                                                </div>
                                                <h3 className="text-white font-bold text-sm text-center">{action.label}</h3>
                                            </motion.button>
                                        );
                                    })}
                                </div>
                            ) : (
                                <>
                                    <div className="h-64 border border-white/5 rounded-3xl flex flex-col items-center justify-center text-gray-500 text-sm mb-6 bg-white/[0.02] backdrop-blur-sm relative overflow-hidden">
                                        <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/5 to-transparent pointer-events-none" />
                                        <div className="w-16 h-16 rounded-full bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center mb-4 text-cyan-400 shadow-[0_0_20px_rgba(6,182,212,0.15)]">
                                            {(() => {
                                                const matched = actions.find(a => a.id === currentAction);
                                                const ActionIcon = matched ? matched.icon : X;
                                                return <ActionIcon className="w-8 h-8" />;
                                            })()}
                                        </div>
                                        <span className="text-cyan-400/50 font-bold uppercase tracking-widest">[ Formulário: {currentAction} ]</span>
                                    </div>

                                    <div className="flex justify-end gap-4 mt-auto">
                                        <motion.button 
                                            whileHover={{ scale: 1.05 }}
                                            whileTap={{ scale: 0.95 }}
                                            onClick={() => setCurrentAction(null)} 
                                            className="px-8 py-3.5 text-sm font-bold text-white hover:bg-white/10 rounded-full transition-all border border-white/10 backdrop-blur-md"
                                        >
                                            Voltar
                                        </motion.button>
                                        <motion.button 
                                            whileHover={{ scale: 1.02 }}
                                            whileTap={{ scale: 0.98 }}
                                            onClick={onClose} 
                                            className="flex items-center gap-2 px-8 py-3.5 bg-gradient-to-r from-cyan-500 to-cyan-400 text-black text-sm font-black rounded-full transition-all shadow-[0_0_30px_rgba(34,211,238,0.3)] hover:shadow-[0_0_50px_rgba(34,211,238,0.5)] tracking-widest uppercase"
                                        >
                                            <Check className="w-5 h-5 fill-black" /> Confirmar
                                        </motion.button>
                                    </div>
                                </>
                            )}
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
