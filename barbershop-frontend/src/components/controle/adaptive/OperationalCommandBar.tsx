'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { UserPlus, CalendarPlus, Users, Calendar, PlayCircle, MoreHorizontal } from 'lucide-react';

interface Props {
    isVisible: boolean;
    onActionClick: (actionId: string) => void;
    onMouseEnter: () => void;
    onMouseLeave: () => void;
}

export function OperationalCommandBar({ isVisible, onActionClick, onMouseEnter, onMouseLeave }: Props) {
    
    const actions = [
        { id: 'add_queue', label: 'Add à fila', icon: UserPlus },
        { id: 'new_appointment', label: 'Novo Agendamento', icon: CalendarPlus },
        { id: 'open_queue', label: 'Fila', icon: Users },
        { id: 'open_agenda', label: 'Agenda', icon: Calendar },
        { id: 'start_attendance', label: 'Iniciar Atendimento', icon: PlayCircle },
        { id: 'more_actions', label: 'Mais Ações', icon: MoreHorizontal },
    ];

    return (
        <AnimatePresence>
            {isVisible && (
                <motion.div
                    key="command-bar"
                    initial={{ opacity: 0, y: 40, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 40, scale: 0.95 }}
                    transition={{ type: 'spring', damping: 25, stiffness: 300 }}
                    className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40"
                    onMouseEnter={onMouseEnter}
                    onMouseLeave={onMouseLeave}
                >
                    <div className="flex items-center gap-2 px-3 py-2 bg-[#0a0a0a]/90 backdrop-blur-2xl border border-white/10 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.8)]">
                        {actions.map((action) => (
                            <button
                                key={action.id}
                                onClick={() => onActionClick(action.id)}
                                className="group flex flex-col items-center justify-center gap-1.5 p-3 min-w-[72px] rounded-xl hover:bg-white/10 transition-colors focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                                aria-label={action.label}
                            >
                                <action.icon className="w-5 h-5 text-gray-400 group-hover:text-cyan-400 transition-colors" />
                                <span className="text-[9px] font-bold text-gray-500 group-hover:text-white uppercase tracking-wider text-center leading-tight">
                                    {action.label}
                                </span>
                            </button>
                        ))}
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
