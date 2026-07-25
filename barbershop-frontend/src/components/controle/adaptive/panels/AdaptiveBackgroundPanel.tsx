import { X, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface BackgroundOption {
    id: string;
    name: string;
    path: string;
    thumb: string;
}

export const BACKGROUND_OPTIONS: BackgroundOption[] = [
    { id: 'default', name: 'Escuro Padrão', path: '', thumb: '' },
    { id: 'premium_dark', name: 'Premium Dark', path: '/backgrounds/premium_dark.png', thumb: '/backgrounds/premium_dark.png' },
    { id: 'vintage_gold', name: 'Vintage Gold', path: '/backgrounds/vintage_gold.png', thumb: '/backgrounds/vintage_gold.png' },
    { id: 'neon_cyber', name: 'Neon Cyberpunk', path: '/backgrounds/neon_cyber.png', thumb: '/backgrounds/neon_cyber.png' },
    { id: 'street_urban', name: 'Street Urban', path: '/backgrounds/street_urban.png', thumb: '/backgrounds/street_urban.png' },
];

interface Props {
    isOpen: boolean;
    onClose: () => void;
    selectedBg: string;
    onSelectBg: (id: string) => void;
    onPreviewBg?: (id: string | null) => void;
}

export function AdaptiveBackgroundPanel({ isOpen, onClose, selectedBg, onSelectBg, onPreviewBg }: Props) {
    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.3 }}
                        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40"
                        onClick={onClose}
                    />

                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: 50 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 50 }}
                        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                        className="fixed inset-x-0 bottom-0 md:inset-auto md:top-1/2 md:left-1/2 md:-translate-x-1/2 md:-translate-y-1/2 w-full max-h-[90vh] md:w-[800px] md:max-w-[95vw] bg-[#0a0a0a]/90 backdrop-blur-2xl border border-white/10 rounded-t-3xl md:rounded-3xl shadow-[0_-20px_50px_rgba(0,0,0,0.5)] md:shadow-[0_0_50px_rgba(0,0,0,0.5)] z-50 flex flex-col overflow-hidden focus:outline-none"
                    >
                        <div className="flex items-center justify-between p-6 border-b border-white/10 shrink-0">
                            <div>
                                <h2 className="text-xl font-bold text-white">Temas de Fundo</h2>
                                <p className="text-sm text-gray-400 font-medium">Personalize o ambiente visual da barbearia</p>
                            </div>
                            <button 
                                onClick={onClose}
                                className="p-2.5 bg-white/5 hover:bg-white/10 rounded-full transition-colors text-white focus:ring-2 focus:ring-cyan-500 focus:outline-none"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 overflow-y-auto">
                            {BACKGROUND_OPTIONS.map((bg) => {
                                const isSelected = selectedBg === bg.id;
                                return (
                                    <button
                                        key={bg.id}
                                        onClick={() => {
                                            onSelectBg(bg.id);
                                            onClose();
                                        }}
                                        onMouseEnter={() => onPreviewBg?.(bg.id)}
                                        onMouseLeave={() => onPreviewBg?.(null)}
                                        className={`relative group rounded-2xl overflow-hidden border-2 text-left transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-cyan-500 ${
                                            isSelected ? 'border-cyan-500 shadow-[0_0_30px_rgba(6,182,212,0.4)] bg-cyan-500/10' : 'border-white/10 hover:border-white/30 hover:shadow-[0_0_20px_rgba(255,255,255,0.1)]'
                                        }`}
                                    >
                                        <div className="aspect-video bg-black relative">
                                            {bg.thumb ? (
                                                <img src={bg.thumb} alt={bg.name} className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity" />
                                            ) : (
                                                <div className="w-full h-full bg-gradient-to-br from-gray-900 to-black flex items-center justify-center">
                                                    <span className="text-gray-600 font-bold">Padrão</span>
                                                </div>
                                            )}
                                            
                                            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                                            
                                            {isSelected && (
                                                <div className="absolute top-2 right-2 w-6 h-6 bg-cyan-500 rounded-full flex items-center justify-center">
                                                    <Check className="w-4 h-4 text-black" />
                                                </div>
                                            )}
                                            
                                            <div className="absolute bottom-3 left-3">
                                                <p className={`font-bold ${isSelected ? 'text-cyan-400' : 'text-white'}`}>{bg.name}</p>
                                            </div>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
}
