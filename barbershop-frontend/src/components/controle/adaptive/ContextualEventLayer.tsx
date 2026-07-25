'use client';

import { OperationalContextEvent } from '@/hooks/useOperationalEvents';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertCircle, Lightbulb, AlertTriangle, Check } from 'lucide-react';

interface Props {
    events: OperationalContextEvent[];
    onResolve: (id: string) => void;
    onDismiss: (id: string) => void;
}

export function ContextualEventLayer({ events, onResolve, onDismiss }: Props) {
    
    // Filtra apenas eventos ativos
    const activeEvents = events.filter(e => !e.resolved);

    // CRITICAL: Domina a tela e força ATTENTION
    const criticalEvent = activeEvents.find(e => e.priority === 'CRITICAL');
    
    // IMPORTANT: Faixa contextual abaixo do nível crítico
    const importantEvent = activeEvents.find(e => e.priority === 'IMPORTANT');
    
    // SUGGESTION: Aviso discreto
    const suggestionEvent = activeEvents.find(e => e.priority === 'SUGGESTION');

    return (
        <div className="fixed inset-0 pointer-events-none z-50 flex flex-col justify-end p-6">
            <AnimatePresence>
                
                {criticalEvent && (
                    <motion.div 
                        key="critical"
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className="fixed inset-0 bg-black/80 backdrop-blur-md pointer-events-auto flex items-center justify-center z-[100] p-4"
                    >
                        <div className="bg-[#1a0f0f] border border-red-500/30 rounded-3xl p-8 w-[500px] max-w-[100%] shadow-[0_20px_50px_rgba(239,68,68,0.2)]">
                            <div className="flex items-center gap-4 mb-4">
                                <div className="p-3 bg-red-500/10 rounded-full">
                                    <AlertTriangle className="w-8 h-8 text-red-500" />
                                </div>
                                <h2 className="text-2xl font-black text-white">{criticalEvent.title}</h2>
                            </div>
                            <p className="text-gray-300 font-medium mb-8 text-lg leading-relaxed">{criticalEvent.description}</p>
                            <div className="flex justify-end gap-3">
                                {criticalEvent.secondaryAction && (
                                    <button onClick={() => onDismiss(criticalEvent.id)} className="px-6 py-3 text-sm font-bold text-white hover:bg-white/5 rounded-xl transition-colors">
                                        {criticalEvent.secondaryAction.label}
                                    </button>
                                )}
                                <button onClick={() => onResolve(criticalEvent.id)} className="flex items-center gap-2 px-8 py-3 bg-red-500 hover:bg-red-400 text-white text-sm font-black rounded-xl transition-colors">
                                    <Check className="w-4 h-4" /> {criticalEvent.primaryAction?.label || 'Resolver e Continuar'}
                                </button>
                            </div>
                        </div>
                    </motion.div>
                )}

                {/* Se não houver crítico, mostra important ou suggestion */}
                {!criticalEvent && (importantEvent || suggestionEvent) && (
                    <motion.div
                        key="contextual"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 20 }}
                        className="absolute bottom-28 left-1/2 -translate-x-1/2 pointer-events-auto"
                    >
                        {importantEvent ? (
                            <div className="flex items-center gap-4 px-5 py-3 bg-[#111] border border-orange-500/30 rounded-2xl shadow-xl">
                                <AlertCircle className="w-5 h-5 text-orange-500" />
                                <div>
                                    <h3 className="text-sm font-bold text-white">{importantEvent.title}</h3>
                                    {importantEvent.description && (
                                        <p className="text-xs text-gray-400">{importantEvent.description}</p>
                                    )}
                                </div>
                                <div className="flex items-center gap-2 ml-4 pl-4 border-l border-white/10">
                                     {importantEvent.dismissible !== false && (
                                         <button onClick={() => onDismiss(importantEvent.id)} className="text-xs font-bold text-gray-500 hover:text-white transition-colors">
                                             {importantEvent.secondaryAction?.label || 'Adiar'}
                                         </button>
                                     )}
                                     <button onClick={() => onResolve(importantEvent.id)} className="px-4 py-2 bg-orange-500/20 hover:bg-orange-500/30 text-orange-400 text-xs font-bold rounded-xl transition-colors">
                                         {importantEvent.primaryAction?.label || 'Resolver'}
                                     </button>
                                </div>
                            </div>
                        ) : suggestionEvent && (
                            <div className="flex items-center gap-4 px-5 py-3 bg-[#0a0a0a]/90 backdrop-blur-xl border border-cyan-500/30 rounded-2xl shadow-xl">
                                <Lightbulb className="w-5 h-5 text-cyan-400" />
                                <div>
                                    <h3 className="text-sm font-bold text-white">{suggestionEvent.title}</h3>
                                </div>
                                <div className="flex items-center gap-2 ml-4 pl-4 border-l border-white/10">
                                     <button onClick={() => onDismiss(suggestionEvent.id)} className="text-xs font-bold text-gray-500 hover:text-white transition-colors">
                                         {suggestionEvent.secondaryAction?.label || 'Ignorar agora'}
                                     </button>
                                     <button onClick={() => onResolve(suggestionEvent.id)} className="px-4 py-2 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-400 text-xs font-bold rounded-xl transition-colors">
                                         {suggestionEvent.primaryAction?.label || 'Ação'}
                                     </button>
                                </div>
                            </div>
                        )}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
