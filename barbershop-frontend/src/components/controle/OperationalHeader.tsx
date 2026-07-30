'use client';

import { RefreshCw, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

interface OperationalHeaderProps {
    onRefresh: () => void;
    isRefreshing: boolean;
}

export function OperationalHeader({ onRefresh, isRefreshing }: OperationalHeaderProps) {
    const today = new Date().toLocaleDateString('pt-BR', {
        weekday: 'long',
        day: '2-digit',
        month: 'long',
    });

    return (
        <header className="sticky top-0 z-40 bg-black/60 backdrop-blur-2xl border-b border-white/5">
            <div className="max-w-screen-2xl mx-auto px-6 py-4 flex items-center justify-between flex-wrap gap-4">
                <div className="flex items-center gap-4">
                    <Link
                        to="/dashboard"
                        className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-white bg-white/5 hover:bg-white/10 border border-white/5 transition-all shrink-0"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" /> Voltar
                    </Link>
                    <div className="flex flex-col">
                        <h1 className="text-2xl font-black bg-gradient-to-r from-white via-gray-200 to-gray-500 bg-clip-text text-transparent capitalize tracking-tight">
                            {today}
                        </h1>
                        <p className="text-sm text-gray-400 font-medium">Barbearia Principal • Aberto até as 20:00</p>
                    </div>
                </div>

                <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2.5 px-4 py-2 rounded-full text-xs font-bold bg-green-500/10 text-green-400 border border-green-500/20 shadow-[0_0_15px_rgba(34,197,94,0.15)]">
                        <span className="relative flex h-2.5 w-2.5">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-green-500"></span>
                        </span>
                        OPERAÇÃO ATIVA
                    </div>
                    
                    <button
                        onClick={onRefresh}
                        disabled={isRefreshing}
                        className="group flex items-center justify-center p-2.5 rounded-xl bg-white/5 border border-white/5 hover:bg-white/10 hover:border-white/10 hover:shadow-[0_0_20px_rgba(255,255,255,0.05)] transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                        title="Atualizar dados"
                    >
                        <RefreshCw className={`w-4 h-4 text-cyan-400 group-hover:text-cyan-300 transition-colors ${isRefreshing ? 'animate-spin' : ''}`} />
                    </button>
                    
                </div>
            </div>
        </header>
    );
}