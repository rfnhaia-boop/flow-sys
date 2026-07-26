'use client';

import type { OperationalAlert } from '@/types/operational-domain';
import { Clock, XCircle, Info, ArrowRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface OperationalAlertsProps {
    alerts: OperationalAlert[];
}

export function OperationalAlerts({ alerts }: OperationalAlertsProps) {
    if (alerts.length === 0) return null;

    const getIcon = (severity: string) => {
        switch (severity) {
            case 'CRITICAL': return <XCircle className="w-6 h-6 text-red-500 drop-shadow-[0_0_8px_rgba(239,68,68,0.8)]" />;
            case 'WARNING': return <Clock className="w-6 h-6 text-yellow-500 drop-shadow-[0_0_8px_rgba(234,179,8,0.8)]" />;
            default: return <Info className="w-6 h-6 text-blue-500 drop-shadow-[0_0_8px_rgba(59,130,246,0.8)]" />;
        }
    };

    const getBg = (severity: string) => {
        switch (severity) {
            case 'CRITICAL': return 'bg-red-500/10 border-red-500/30 shadow-[0_0_20px_rgba(239,68,68,0.1)]';
            case 'WARNING': return 'bg-yellow-500/10 border-yellow-500/30 shadow-[0_0_20px_rgba(234,179,8,0.1)]';
            default: return 'bg-blue-500/10 border-blue-500/30 shadow-[0_0_20px_rgba(59,130,246,0.1)]';
        }
    };

    return (
        <div className="flex flex-col gap-3">
            <AnimatePresence>
                {alerts.map((alert) => (
                    <motion.div
                        key={alert.id}
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        whileHover={{ scale: 1.02 }}
                        className={`p-4 rounded-2xl border flex gap-4 backdrop-blur-md transition-all ${getBg(alert.severity)}`}
                    >
                        <div className="mt-0.5">{getIcon(alert.severity)}</div>
                        <div className="flex-1">
                            <div className="flex justify-between items-start mb-1.5">
                                <h4 className="text-sm font-bold text-white tracking-wide">{alert.title}</h4>
                                <span className="text-[10px] text-white/50 font-medium px-2 py-0.5 rounded-full bg-black/40 border border-white/5">{alert.time}</span>
                            </div>
                            <p className="text-xs text-gray-300 mb-3 leading-relaxed">{alert.description}</p>
                            <button className="group flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-white bg-black/40 hover:bg-black/60 px-3 py-1.5 rounded-lg border border-white/10 transition-all">
                                {alert.suggestedAction}
                                <ArrowRight className="w-3 h-3 opacity-50 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
                            </button>
                        </div>
                    </motion.div>
                ))}
            </AnimatePresence>
        </div>
    );
}