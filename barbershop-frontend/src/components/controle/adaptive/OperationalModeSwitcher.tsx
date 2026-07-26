'use client';

import type { ControlExperience } from '@/hooks/useOperationalState';
import { LayoutDashboard, MonitorPlay } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useState } from 'react';

interface Props {
    experience: ControlExperience;
    onChange: (mode: ControlExperience) => void;
}

export function OperationalModeSwitcher({ experience, onChange }: Props) {
    const isTV = experience === 'ADAPTIVE';

    return (
        <div className="fixed bottom-6 right-6 z-50">
            <button
                onClick={() => onChange(isTV ? 'CLASSIC' : 'ADAPTIVE')}
                className="flex items-center gap-2 px-5 py-3 rounded-full border bg-black/80 border-white/10 hover:bg-black hover:border-white/20 transition-all text-xs font-bold uppercase tracking-wider text-white shadow-2xl backdrop-blur-md focus:outline-none focus:ring-2 focus:ring-cyan-500"
            >
                {isTV ? (
                    <span className="flex items-center gap-2">
                        <LayoutDashboard className="w-4 h-4" />
                        <span>Painel Completo</span>
                    </span>
                ) : (
                    <span className="flex items-center gap-2">
                        <MonitorPlay className="w-4 h-4" />
                        <span>Modo Foco</span>
                    </span>
                )}
            </button>
        </div>
    );
}
