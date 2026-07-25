'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { Command } from 'lucide-react';

interface Props {
    isVisible: boolean;
    onTrigger: () => void;
}

export function OperationalControlTrigger({ isVisible, onTrigger }: Props) {
    return (
        <AnimatePresence>
            {isVisible && (
                <motion.div
                    key="trigger"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 20 }}
                    className="fixed bottom-8 left-1/2 -translate-x-1/2 z-30"
                >
                    <button
                        onClick={onTrigger}
                        className="group flex items-center gap-2 px-6 py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-full backdrop-blur-md transition-all shadow-[0_0_20px_rgba(255,255,255,0.02)] hover:shadow-[0_0_20px_rgba(255,255,255,0.05)] text-white/50 hover:text-white"
                    >
                        <Command className="w-4 h-4 opacity-50 group-hover:opacity-100" />
                        <span className="text-[10px] font-bold uppercase tracking-widest">Controles</span>
                    </button>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
