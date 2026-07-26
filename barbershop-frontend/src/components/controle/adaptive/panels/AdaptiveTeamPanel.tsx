import type { OperationalProfessional } from '@/types/operational-domain';
import { ProfessionalStatusGrid } from '../../ProfessionalStatusGrid';
import { X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useEffect, useRef } from 'react';

interface Props {
    isOpen: boolean;
    onClose: () => void;
    professionals: OperationalProfessional[];
    isEmbedded?: boolean;
}

export function AdaptiveTeamPanel({ isOpen, onClose, professionals, isEmbedded = false }: Props) {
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
                        <h2 className="text-xl font-bold text-white">Equipe Hoje</h2>
                        <p className="text-sm text-gray-400 font-medium">{professionals.length} profissionais ativos</p>
                    </div>
                    <button 
                        onClick={onClose}
                        className="p-2.5 bg-white/5 hover:bg-white/10 rounded-full transition-colors text-white focus:ring-2 focus:ring-cyan-500"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>
                
                <div className="flex-1 overflow-y-auto p-6 min-h-0">
                    <ProfessionalStatusGrid professionals={professionals} />
                </div>
            </div>
        );
    }

    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    {/* Overlay de Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.4 }}
                        className="fixed inset-0 bg-black/80 backdrop-blur-md z-40 overflow-hidden"
                        onClick={onClose}
                    >
                        {/* Iluminação Ambiental Holográfica */}
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[100vw] md:w-[900px] h-[900px] bg-cyan-600/10 blur-[150px] rounded-full pointer-events-none" />
                    </motion.div>

                    {/* Modal Central */}
                    <motion.div
                        ref={panelRef}
                        tabIndex={-1}
                        initial={{ opacity: 0, scale: 0.95, y: 30 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 30 }}
                        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                        className="fixed inset-x-0 bottom-0 md:inset-auto md:top-1/2 md:left-1/2 md:-translate-x-1/2 md:-translate-y-1/2 w-full max-h-[95vh] md:w-[1000px] md:h-[85vh] bg-[#050505]/70 backdrop-blur-3xl border border-white/5 rounded-t-3xl md:rounded-3xl shadow-[0_20px_60px_rgba(0,0,0,0.8)] z-50 flex flex-col focus:outline-none"
                    >
                        <div className="flex items-center justify-between p-8 pb-4 shrink-0 relative z-10">
                            <div>
                                <h2 className="text-3xl font-black text-white tracking-widest uppercase drop-shadow-md">Equipe Hoje</h2>
                                <p className="text-cyan-400/80 font-bold tracking-widest uppercase text-[10px] mt-1">{professionals.length} profissionais ativos</p>
                            </div>
                            <button 
                                onClick={onClose}
                                className="p-3 bg-white/5 hover:bg-white/10 rounded-full transition-all text-white hover:scale-105 active:scale-95 border border-white/10 shadow-[0_0_15px_rgba(255,255,255,0.05)] backdrop-blur-md"
                            >
                                <X className="w-6 h-6" />
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-8 pt-4 min-h-0 relative z-10">
                            <ProfessionalStatusGrid professionals={professionals} />
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
}