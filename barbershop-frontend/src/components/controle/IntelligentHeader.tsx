'use client';

import type { OperationalAttendance, OperationalQueueItem, OperationalDaySummary } from '@/types/operational-domain';
import { Plus, ChevronDown, ArrowLeft } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';

interface Props {
    operations: OperationalAttendance[];
    queue: OperationalQueueItem[];
    summary: OperationalDaySummary;
    onNewAction?: () => void;
}

export function IntelligentHeader({ operations, queue, summary, onNewAction }: Props) {
    const delays = operations.filter(o => o.delayIndicator === 'DELAYED' || o.delayIndicator === 'CRITICAL');
    const longestWait = queue.length > 0 ? Math.max(...queue.map(q => q.waitingTimeMinutes)) : 0;
    
    let alertMessage = null;
    let alertType = 'none';

    if (longestWait >= 40) {
        alertMessage = `Cliente aguardando há ${longestWait} minutos`;
        alertType = 'critical';
    } else if (delays.length > 0) {
        alertMessage = `${delays.length} atraso${delays.length > 1 ? 's' : ''} detectado${delays.length > 1 ? 's' : ''}`;
        alertType = 'warning';
    }

    return (
        <div className="flex flex-col md:flex-row items-center justify-between gap-4 py-3 px-5 bg-black/40 backdrop-blur-md rounded-2xl border border-white/5 shadow-lg transition-all duration-300">

            <div className="flex items-center gap-4">
                <Link
                    to="/dashboard"
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-white/5 hover:bg-white/10 border border-white/5 transition-all shrink-0"
                >
                    <ArrowLeft className="w-3.5 h-3.5" /> <span className="hidden md:inline">Voltar</span>
                </Link>
                <AnimatePresence mode="wait">
                    {alertMessage ? (
                        <motion.div 
                            key="alert"
                            initial={{ opacity: 0, y: 5 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -5 }}
                            transition={{ duration: 0.2 }}
                            className="flex items-center gap-2"
                        >
                            {alertType === 'critical' ? '🔴' : '⚠'}
                            <span className={`text-sm font-bold tracking-wide ${alertType === 'critical' ? 'text-red-400' : 'text-yellow-400'}`}>
                                {alertMessage}
                            </span>
                        </motion.div>
                    ) : (
                        <motion.div 
                            key="normal"
                            initial={{ opacity: 0, y: 5 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -5 }}
                            transition={{ duration: 0.2 }}
                            className="flex items-center text-sm font-medium text-gray-400"
                        >
                            <span className="text-white font-bold mr-1">{summary.inProgress}</span> <span className="hidden md:inline">em atendimento</span>
                            <span className="text-gray-700 mx-2 md:mx-3">•</span> 
                            <span className="text-white font-bold mr-1">{summary.waiting}</span> <span className="hidden md:inline">aguardando</span>
                            <span className="text-gray-700 mx-2 md:mx-3">•</span> 
                            <span className="text-green-400 font-bold mr-1">R$ {summary.dailyRevenue.toFixed(0)}</span> <span className="hidden md:inline">hoje</span>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            <div className="flex items-center gap-2 w-full md:w-auto justify-end">
                <button 
                    onClick={onNewAction}
                    className="flex items-center gap-2 px-3 py-1.5 bg-white/5 hover:bg-white/10 active:scale-95 text-white rounded-lg text-xs font-bold transition-all duration-200 border border-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                >
                    <Plus className="w-4 h-4 text-cyan-400" />
                    <span className="hidden md:inline">Nova Ação</span>
                    <ChevronDown className="w-3.5 h-3.5 opacity-40 ml-1 hidden md:block" />
                </button>
            </div>
        </div>
    );
}