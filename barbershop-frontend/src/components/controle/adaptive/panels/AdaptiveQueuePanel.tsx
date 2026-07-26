'use client';

import type { OperationalQueueItem } from '@/types/operational-domain';
import { WaitingQueueTable } from '../../WaitingQueueTable';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';

interface Props {
    isOpen: boolean;
    onClose: () => void;
    queue: OperationalQueueItem[];
    isEmbedded?: boolean;
    onCall: (id: string) => Promise<void>;
    onStart: (id: string) => Promise<void>;
    onNoShow: (id: string) => Promise<void>;
    pendingId?: string | null;
}

export function AdaptiveQueuePanel({ isOpen, onClose, queue, isEmbedded = false, onCall, onStart, onNoShow, pendingId }: Props) {
    const panelRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (isOpen && !isEmbedded) {
            panelRef.current?.focus();
            const handleKeyDown = (e: KeyboardEvent) => {
                if (e.key === 'Escape') onClose();
            };
            window.addEventListener('keydown', handleKeyDown);
            return () => window.removeEventListener('keydown', handleKeyDown);
        }
    }, [isOpen, onClose, isEmbedded]);

    if (isEmbedded) {
        return (
            <div className="flex-1 flex flex-col min-h-0 bg-transparent h-full">
                <div className="flex items-center justify-between p-6 border-b border-white/10 shrink-0">
                    <div>
                        <h2 className="text-xl font-bold text-white">Fila de Espera</h2>
                        <p className="text-sm text-gray-400 font-medium">{queue.length} clientes aguardando</p>
                    </div>
                    <button 
                        onClick={onClose}
                        className="p-2.5 bg-white/5 hover:bg-white/10 rounded-full transition-colors text-white focus:ring-2 focus:ring-cyan-500"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>
                
                <div className="flex-1 overflow-y-auto p-4 min-h-0">
                    <WaitingQueueTable queue={queue} onCall={onCall} onStart={onStart} onNoShow={onNoShow} pendingId={pendingId} />
                </div>
            </div>
        );
    }

    return (
        <>
            <AnimatePresence>
                {isOpen && (
                    <motion.div 
                        key="queue-bg"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm"
                        onClick={onClose}
                    />
                )}
            </AnimatePresence>
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        key="queue-panel"
                        initial={{ opacity: 0, y: 50 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 50 }}
                        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                        className="fixed inset-x-0 bottom-0 md:inset-auto md:top-0 md:right-0 md:bottom-0 w-full max-h-[90vh] md:max-h-none md:w-[450px] bg-[#0a0a0a] md:border-l border-white/10 rounded-t-3xl md:rounded-none z-50 shadow-[0_-20px_50px_rgba(0,0,0,0.8)] md:shadow-[0_0_50px_rgba(0,0,0,0.8)] flex flex-col focus:outline-none"
                        tabIndex={-1}
                        ref={panelRef}
                        aria-label="Painel de Fila de Espera"
                    >
                        <div className="flex items-center justify-between p-6 border-b border-white/10">
                            <div>
                                <h2 className="text-xl font-bold text-white">Fila de Espera</h2>
                                <p className="text-sm text-gray-400 font-medium">{queue.length} clientes aguardando</p>
                            </div>
                            <button 
                                onClick={onClose}
                                className="p-2.5 bg-white/5 hover:bg-white/10 rounded-full transition-colors text-white focus:ring-2 focus:ring-cyan-500"
                                aria-label="Fechar fila"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        
                        <div className="flex-1 overflow-y-auto p-4">
                            <WaitingQueueTable queue={queue} onCall={onCall} onStart={onStart} onNoShow={onNoShow} pendingId={pendingId} />
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    );
}
