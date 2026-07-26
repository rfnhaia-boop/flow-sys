'use client';

import type { OperationalAppointment, OperationalProfessional } from '@/types/operational-domain';
import { ChevronLeft, ChevronRight, X, Calendar as CalendarIcon } from 'lucide-react';
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { DailyAgendaTimeline } from './DailyAgendaTimeline';

interface Props {
    agenda: OperationalAppointment[];
    professionals: OperationalProfessional[];
}

export function MonthlyAgendaCalendar({ agenda, professionals }: Props) {
    const [currentDate, setCurrentDate] = useState(new Date());
    const [selectedDay, setSelectedDay] = useState<number | null>(null);

    // Dados baseados no mês atual
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const today = new Date();
    
    // Config do Calendario
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstDayOfMonth = new Date(year, month, 1).getDay(); // 0 = Domingo, 1 = Segunda
    const monthName = currentDate.toLocaleString('pt-BR', { month: 'long' });

    // Gerar grid de dias
    const days = [];
    for (let i = 0; i < firstDayOfMonth; i++) {
        days.push(null); // Espaços vazios antes do dia 1
    }
    for (let i = 1; i <= daysInMonth; i++) {
        days.push(i);
    }

    const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
    const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1));

    // Como nossos dados mockados não tem "data", vamos assumir que eles são de hoje.
    const isToday = (day: number) => {
        return day === today.getDate() && month === today.getMonth() && year === today.getFullYear();
    };

    return (
        <div className="w-full h-full flex flex-col items-center pt-8">
            <div className="w-full max-w-3xl bg-[#0a0a0a]/50 backdrop-blur-xl border border-white/10 rounded-3xl p-8 shadow-2xl">
                
                {/* Header do Mes */}
                <div className="flex items-center justify-between mb-8">
                    <h2 className="text-2xl font-bold text-white capitalize flex items-center gap-3">
                        <CalendarIcon className="w-6 h-6 text-cyan-400" />
                        {monthName} {year}
                    </h2>
                    <div className="flex gap-2">
                        <button onClick={prevMonth} className="p-2 bg-white/5 hover:bg-white/10 rounded-full transition-colors text-white">
                            <ChevronLeft className="w-5 h-5" />
                        </button>
                        <button onClick={nextMonth} className="p-2 bg-white/5 hover:bg-white/10 rounded-full transition-colors text-white">
                            <ChevronRight className="w-5 h-5" />
                        </button>
                    </div>
                </div>

                {/* Dias da Semana */}
                <div className="grid grid-cols-7 gap-2 mb-4">
                    {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sab'].map(d => (
                        <div key={d} className="text-center text-xs font-bold text-gray-500 uppercase tracking-wider">
                            {d}
                        </div>
                    ))}
                </div>

                {/* Grid do Calendario */}
                <div className="grid grid-cols-7 gap-2">
                    {days.map((day, index) => {
                        if (day === null) {
                            return <div key={`empty-${index}`} className="aspect-square rounded-2xl bg-transparent" />;
                        }

                        const hasAppointments = isToday(day) && agenda.length > 0;
                        const isCurrentDay = isToday(day);

                        return (
                            <button
                                key={day}
                                onClick={() => setSelectedDay(day)}
                                className={`group aspect-square rounded-2xl flex flex-col items-center justify-center relative transition-all border ${
                                    isCurrentDay ? 'bg-cyan-500/20 border-cyan-500/40 text-cyan-300' : 
                                    'bg-white/5 border-white/5 text-gray-300 hover:bg-white/10 hover:border-white/10'
                                }`}
                            >
                                <span className={`text-lg font-bold ${isCurrentDay ? 'text-cyan-400' : 'text-gray-300'}`}>
                                    {day}
                                </span>
                                
                                {hasAppointments && (
                                    <>
                                        {/* Barra de Ocupação */}
                                        <div className="absolute bottom-2 left-3 right-3 h-1 bg-black/40 rounded-full overflow-hidden border border-white/5">
                                            <div 
                                                className={`h-full ${agenda.some(a => a.hasConflict) ? 'bg-red-500' : 'bg-cyan-500'}`}
                                                style={{ width: `${Math.min(100, (agenda.length / 15) * 100)}%` }}
                                            />
                                        </div>

                                        {/* Tooltip on Hover */}
                                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-max opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-200 z-50 bg-[#0a0a0a] border border-white/10 rounded-xl p-3 shadow-[0_10px_40px_rgba(0,0,0,0.9)] text-left">
                                            <p className="text-sm font-bold text-white mb-1">{agenda.length} atendimentos</p>
                                            {agenda.some(a => a.hasConflict) && (
                                                <p className="text-xs font-bold text-red-400 mb-1">⚠ Contém conflitos</p>
                                            )}
                                            <p className="text-xs font-medium text-gray-400 mt-1 pt-1 border-t border-white/10">Ocupação: ~{Math.round((agenda.length / 15) * 100)}%</p>
                                        </div>
                                    </>
                                )}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Modal de Agendamentos do Dia */}
            <AnimatePresence>
                {selectedDay !== null && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                        <motion.div 
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                            onClick={() => setSelectedDay(null)}
                        />
                        <motion.div 
                            initial={{ opacity: 0, scale: 0.95, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 20 }}
                            className="relative w-full max-w-lg max-h-[80vh] flex flex-col bg-[#0a0a0a] border border-white/10 rounded-3xl shadow-[0_20px_60px_rgba(0,0,0,0.8)] overflow-hidden"
                        >
                            <div className="p-6 border-b border-white/10 flex justify-between items-center bg-black/40 shrink-0">
                                <div>
                                    <h3 className="text-xl font-bold text-white">
                                        Agenda do Dia {selectedDay}
                                    </h3>
                                    <p className="text-sm text-gray-400">
                                        {isToday(selectedDay) ? `${agenda.length} agendamentos` : 'Nenhum agendamento'}
                                    </p>
                                </div>
                                <button 
                                    onClick={() => setSelectedDay(null)}
                                    className="p-2 bg-white/5 hover:bg-white/10 rounded-full transition-colors text-white"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            <div className="p-6 overflow-y-auto flex-1">
                                {isToday(selectedDay) ? (
                                    <DailyAgendaTimeline agenda={agenda} />
                                ) : (
                                    <div className="text-center text-gray-500 py-10">
                                        Nenhum compromisso marcado para este dia.
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
}