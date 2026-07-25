'use client';

import { motion } from 'framer-motion';
import { Square } from 'lucide-react';
import { useState, useEffect } from 'react';

interface Props {
    startTime: number;
    onEndRequest: () => void;
    onAddEntry: () => void;
    onAddWithdrawal: () => void;
}

export function ActiveOperationBadge({ startTime, onEndRequest, onAddEntry, onAddWithdrawal }: Props) {
    const [timeOpen, setTimeOpen] = useState('00:00');

    // Timer funcional atualizando a cada segundo usando a data global de inicio
    useEffect(() => {
        const interval = setInterval(() => {
            const now = new Date();
            const diffMs = now.getTime() - startTime;
            const hrs = Math.floor(diffMs / 3600000);
            const mins = Math.floor((diffMs % 3600000) / 60000);
            const secs = Math.floor((diffMs % 60000) / 1000);

            if (hrs > 0) {
                setTimeOpen(`${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`);
            } else {
                setTimeOpen(`${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`);
            }
        }, 1000);
        return () => clearInterval(interval);
    }, [startTime]);

    return (
        <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: 'spring', damping: 20, stiffness: 200 }}
            className="flex items-center gap-3 bg-black/60 backdrop-blur-xl border border-white/10 rounded-full pl-4 pr-1.5 py-1.5 shadow-[0_10px_30px_rgba(0,0,0,0.5)]"
        >
            <div className="flex items-center gap-2.5">
                <div className="relative flex items-center justify-center">
                    <div className="absolute w-3 h-3 rounded-full bg-green-500/20 animate-ping" />
                    <div className="w-2 h-2 rounded-full bg-green-400 shadow-[0_0_10px_rgba(74,222,128,0.8)]" />
                </div>
                <span className="text-[10px] font-black text-white uppercase tracking-widest hidden sm:inline">Operação Ativa</span>
                <span className="text-xs font-bold text-green-400 font-mono hidden sm:inline border-l border-white/10 pl-2.5">{timeOpen}</span>
            </div>

            <button onClick={onAddEntry} className="hidden sm:flex h-8 items-center rounded-full border border-green-500/20 bg-green-500/10 px-3 text-[10px] font-black uppercase tracking-wide text-green-300 hover:bg-green-500/20">+ Entrada</button>
            <button onClick={onAddWithdrawal} className="hidden sm:flex h-8 items-center rounded-full border border-red-500/20 bg-red-500/10 px-3 text-[10px] font-black uppercase tracking-wide text-red-300 hover:bg-red-500/20">− Retirada</button>

            <button
                onClick={onEndRequest}
                className="flex items-center justify-center w-8 h-8 rounded-full bg-red-500/10 hover:bg-red-500 hover:text-white text-red-400 border border-red-500/20 hover:border-red-500 transition-all duration-300"
                title="Encerrar Operação"
            >
                <Square className="w-3.5 h-3.5 fill-current" />
            </button>
        </motion.div>
    );
}
