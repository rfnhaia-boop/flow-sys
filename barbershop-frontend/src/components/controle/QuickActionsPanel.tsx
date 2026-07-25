'use client';

import { useState } from 'react';
import { CalendarPlus, UserPlus, PlayCircle, Tag, Ban, Coffee, CheckCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface Props {
    isSlim?: boolean;
}

export function QuickActionsPanel({ isSlim = false }: Props) {
    const [toastMessage, setToastMessage] = useState<string | null>(null);

    const actions = [
        { id: 'agendar', icon: CalendarPlus, label: 'Novo Agendamento', color: 'text-blue-400 bg-blue-500/10 border-blue-500/20 hover:bg-blue-500/20 hover:shadow-[0_0_20px_rgba(59,130,246,0.15)]' },
        { id: 'fila', icon: UserPlus, label: 'Add Cliente Fila', color: 'text-green-400 bg-green-500/10 border-green-500/20 hover:bg-green-500/20 hover:shadow-[0_0_20px_rgba(34,197,94,0.15)]' },
        { id: 'iniciar', icon: PlayCircle, label: 'Iniciar Atendimento', color: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20 hover:bg-cyan-500/20 hover:shadow-[0_0_20px_rgba(6,182,212,0.15)]' },
        { id: 'venda', icon: Tag, label: 'Venda Rápida', color: 'text-purple-400 bg-purple-500/10 border-purple-500/20 hover:bg-purple-500/20 hover:shadow-[0_0_20px_rgba(168,85,247,0.15)]' },
        { id: 'bloquear', icon: Ban, label: 'Bloquear Horário', color: 'text-red-400 bg-red-500/10 border-red-500/20 hover:bg-red-500/20 hover:shadow-[0_0_20px_rgba(239,68,68,0.15)]' },
        { id: 'pausa', icon: Coffee, label: 'Pausa Profissional', color: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20 hover:bg-yellow-500/20 hover:shadow-[0_0_20px_rgba(234,179,8,0.15)]' },
    ];

    const handleAction = (label: string) => {
        setToastMessage(`Ação simulada: ${label}`);
        setTimeout(() => setToastMessage(null), 3000);
    };

    return (
        <div className="relative grid grid-cols-3 lg:grid-cols-6 gap-3">
            
            {/* Fake Toast Notification */}
            <AnimatePresence>
                {toastMessage && (
                    <motion.div
                        initial={{ opacity: 0, y: -20, x: '-50%', scale: 0.9 }}
                        animate={{ opacity: 1, y: 0, x: '-50%', scale: 1 }}
                        exit={{ opacity: 0, y: -20, x: '-50%', scale: 0.9 }}
                        className="fixed top-24 left-1/2 z-50 flex items-center gap-3 bg-black/95 border border-cyan-500/50 text-white px-5 py-3 rounded-2xl shadow-[0_0_40px_rgba(6,182,212,0.3)] backdrop-blur-xl"
                    >
                        <CheckCircle2 className="w-5 h-5 text-cyan-400" />
                        <span className="text-sm font-bold tracking-wide">{toastMessage}</span>
                    </motion.div>
                )}
            </AnimatePresence>

            {actions.map((action, i) => {
                const Icon = action.icon;
                return (
                    <motion.button
                        key={action.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        whileHover={{ scale: 1.02, y: -2 }}
                        whileTap={{ scale: 0.98 }}
                        transition={{ delay: i * 0.05, duration: 0.2 }}
                        className={`group relative overflow-hidden flex ${isSlim ? 'flex-row gap-2 px-4 py-3' : 'flex-col p-4'} items-center justify-center rounded-2xl border transition-all duration-300 ${action.color}`}
                        onClick={() => handleAction(action.label)}
                    >
                        {/* Ripple Effect Background */}
                        <div className="absolute inset-0 bg-white/0 group-hover:bg-white/[0.05] transition-colors duration-300" />
                        
                        <Icon className={`${isSlim ? 'w-4 h-4' : 'w-6 h-6 mb-2'} relative z-10`} />
                        <span className={`${isSlim ? 'text-[11px]' : 'text-xs'} font-bold text-center leading-tight relative z-10 tracking-wide text-white group-hover:text-white/90`}>{action.label}</span>
                    </motion.button>
                )
            })}
        </div>
    );
}
