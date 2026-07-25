'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Bug, X } from 'lucide-react';
import { OperationalContextEvent } from '@/hooks/useOperationalEvents';

interface Props {
    onAddEvent: (event: Omit<OperationalContextEvent, 'id' | 'createdAt' | 'resolved'>) => void;
}

export function OperationalEventSimulator({ onAddEvent }: Props) {
    const [isOpen, setIsOpen] = useState(false);

    const triggerClientArrived = () => {
        onAddEvent({
            type: 'CLIENT_ARRIVED',
            priority: 'SUGGESTION',
            title: 'Cliente chegou',
            description: 'Pedro Santos chegou para o horário das 15h.',
            primaryAction: { label: 'Confirmar chegada', action: 'confirm' },
            secondaryAction: { label: 'Colocar na fila', action: 'queue' },
            dismissible: true
        });
    };

    const triggerProfessionalAvailable = () => {
        onAddEvent({
            type: 'PROFESSIONAL_AVAILABLE',
            priority: 'SUGGESTION',
            title: 'Profissional livre',
            description: 'Roberto está livre. Bruno aguarda há 18 minutos.',
            primaryAction: { label: 'Chamar Bruno', action: 'call' },
            secondaryAction: { label: 'Ignorar agora', action: 'ignore' },
            dismissible: true
        });
    };

    const triggerLongWait = () => {
        onAddEvent({
            type: 'LONG_WAIT',
            priority: 'IMPORTANT',
            title: 'Espera excessiva',
            description: 'Bruno aguarda há 32 minutos na fila.',
            primaryAction: { label: 'Chamar próximo', action: 'call_next' },
            secondaryAction: { label: 'Adiar aviso', action: 'postpone' },
            dismissible: true
        });
    };

    const triggerOperationBlocked = () => {
        onAddEvent({
            type: 'OPERATION_BLOCKED',
            priority: 'CRITICAL',
            title: 'Operação bloqueada',
            description: 'Não foi possível iniciar o atendimento: conflito operacional identificado na Cadeira Principal.',
            primaryAction: { label: 'Resolver conflito', action: 'resolve' },
            secondaryAction: { label: 'Abrir detalhes', action: 'details' },
            dismissible: false
        });
    };

    // Idealmente não renderizamos em produção real, mas como o NEXT_PUBLIC_ENV ou NODE_ENV pode estar complexo, 
    // manteremos simples. O usuário pediu apenas em ambiente de desenvolvimento.
    if (!import.meta.env.DEV) return null;

    return (
        <div className="fixed top-4 left-4 z-[999]">
            {!isOpen ? (
                <button onClick={() => setIsOpen(true)} className="p-3 bg-fuchsia-600/50 hover:bg-fuchsia-600 rounded-full text-white shadow-lg backdrop-blur-md transition-all">
                    <Bug className="w-5 h-5" />
                </button>
            ) : (
                <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="bg-black/90 backdrop-blur-xl border border-fuchsia-500/30 p-5 rounded-2xl shadow-2xl w-[280px]">
                    <div className="flex justify-between items-center mb-4 pb-3 border-b border-white/10">
                        <h3 className="text-fuchsia-400 font-bold text-xs uppercase tracking-widest flex items-center gap-2"><Bug className="w-4 h-4"/> DEV Simulator</h3>
                        <button onClick={() => setIsOpen(false)} className="p-1 bg-white/5 hover:bg-white/10 rounded-full"><X className="w-4 h-4 text-white" /></button>
                    </div>
                    <div className="flex flex-col gap-2">
                        <button onClick={triggerClientArrived} className="text-xs text-left px-3 py-2.5 font-bold bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 rounded-xl hover:bg-cyan-500/20 transition-colors">
                            SUGGESTION: Cliente Chegou
                        </button>
                        <button onClick={triggerProfessionalAvailable} className="text-xs text-left px-3 py-2.5 font-bold bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 rounded-xl hover:bg-cyan-500/20 transition-colors">
                            SUGGESTION: Prof. Livre
                        </button>
                        <button onClick={triggerLongWait} className="text-xs text-left px-3 py-2.5 font-bold bg-orange-500/10 text-orange-400 border border-orange-500/20 rounded-xl hover:bg-orange-500/20 transition-colors">
                            IMPORTANT: Espera Excessiva
                        </button>
                        <button onClick={triggerOperationBlocked} className="text-xs text-left px-3 py-2.5 font-bold bg-red-500/10 text-red-400 border border-red-500/20 rounded-xl hover:bg-red-500/20 transition-colors">
                            CRITICAL: Bloqueio
                        </button>
                    </div>
                </motion.div>
            )}
        </div>
    );
}
