'use client';

import type { OperationalDaySummary } from '@/types/operational-domain';
import { motion } from 'framer-motion';

interface OperationalSummaryProps {
    summary: OperationalDaySummary;
    isSlim?: boolean;
}

export function OperationalSummary({ summary, isSlim = false }: OperationalSummaryProps) {
    const cards = [
        { title: 'Concluídos', value: summary.completed, color: 'text-green-400', bgGlow: 'hover:shadow-[0_0_30px_rgba(34,197,94,0.15)]' },
        { title: 'Aguardando', value: summary.waiting, color: 'text-yellow-400', bgGlow: 'hover:shadow-[0_0_30px_rgba(234,179,8,0.15)]' },
        { title: 'Em Atendimento', value: summary.inProgress, color: 'text-cyan-400', bgGlow: 'hover:shadow-[0_0_30px_rgba(6,182,212,0.15)]' },
        { title: 'Próximos', value: summary.upcoming, color: 'text-blue-400', bgGlow: 'hover:shadow-[0_0_30px_rgba(59,130,246,0.15)]' },
        { title: 'Tempo Médio Espera', value: `${summary.avgWaitingTimeMinutes} min`, color: 'text-orange-400', bgGlow: 'hover:shadow-[0_0_30px_rgba(249,115,22,0.15)]' },
        { title: 'Faturamento', value: `R$ ${summary.dailyRevenue.toFixed(2)}`, color: 'text-purple-400', bgGlow: 'hover:shadow-[0_0_30px_rgba(168,85,247,0.15)]' },
    ];

    return (
        <div className={`grid grid-cols-3 lg:grid-cols-6 gap-3 ${isSlim ? 'mb-0' : 'mb-8'}`}>
            {cards.map((card, i) => (
                <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05, duration: 0.4, ease: 'easeOut' }}
                    whileHover={{ scale: 1.03, y: -2 }}
                    className={`relative overflow-hidden ${isSlim ? 'p-2.5' : 'p-4'} bg-gradient-to-br from-white/[0.03] to-transparent border border-white/5 rounded-2xl flex flex-col items-center justify-center text-center transition-all duration-300 ${card.bgGlow} group backdrop-blur-md`}
                >
                    <div className="absolute inset-0 bg-gradient-to-t from-white/[0.02] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                    
                    <p className={`${isSlim ? 'text-[10px]' : 'text-xs'} text-gray-400 font-medium mb-1 z-10`}>{card.title}</p>
                    <p className={`${isSlim ? 'text-lg' : 'text-2xl'} font-black ${card.color} tracking-tight z-10 drop-shadow-md`}>{card.value}</p>
                </motion.div>
            ))}
        </div>
    );
}