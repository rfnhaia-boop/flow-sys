'use client';
import { motion } from 'framer-motion';

export function OperationalAmbientBackground() {
    return (
        <div className="fixed inset-0 z-0 pointer-events-none bg-[#030303] overflow-hidden">
            {/* Movimento muito lento, contraste baixo para não competir com os cards */}
            <div className="absolute inset-0 opacity-40 mix-blend-screen">
                <motion.div 
                    animate={{ x: [0, 40, 0], y: [0, -20, 0] }}
                    transition={{ duration: 25, repeat: Infinity, ease: "linear" }}
                    className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-cyan-700/10 blur-[150px] rounded-full" 
                />
                <motion.div 
                    animate={{ x: [0, -30, 0], y: [0, 30, 0] }}
                    transition={{ duration: 30, repeat: Infinity, ease: "linear" }}
                    className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[60%] bg-blue-800/10 blur-[180px] rounded-full" 
                />
            </div>
            
            {/* Grid bem suave apenas para dar profundidade de "sistema" */}
            <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff02_1px,transparent_1px),linear-gradient(to_bottom,#ffffff02_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_70%_70%_at_50%_50%,#000_60%,transparent_100%)]" />
        </div>
    );
}
