'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDownToLine, ArrowUpFromLine, Check, X } from 'lucide-react';
import { useState } from 'react';
import type { OperationalCashMovementType } from '@/types/operationalJourney';

interface Props {
    type: OperationalCashMovementType | null;
    isSubmitting: boolean;
    errorMessage?: string | null;
    onClose: () => void;
    onConfirm: (input: { type: OperationalCashMovementType; amount: number; description: string }) => Promise<void>;
}

export function CashMovementModal({ type, isSubmitting, errorMessage, onClose, onConfirm }: Props) {
    const [amount, setAmount] = useState('');
    const [description, setDescription] = useState('');
    const isEntry = type === 'ENTRY';
    const Icon = isEntry ? ArrowDownToLine : ArrowUpFromLine;
    const title = isEntry ? 'Adicionar entrada' : 'Registrar retirada';

    return <AnimatePresence>{type && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[170] grid place-items-center bg-black/80 p-4">
        <motion.div initial={{ y: 28, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 28, opacity: 0 }} className="w-full max-w-md rounded-3xl border border-white/10 bg-[#101114] p-6 shadow-2xl">
            <div className="mb-7 flex items-center justify-between"><div className="flex items-center gap-3"><div className={`grid h-11 w-11 place-items-center rounded-2xl ${isEntry ? 'bg-green-500/15 text-green-400' : 'bg-red-500/15 text-red-400'}`}><Icon className="h-5 w-5" /></div><div><h2 className="font-black uppercase tracking-wider text-white">{title}</h2><p className="text-xs text-white/45">Movimento de caixa da jornada ativa</p></div></div><button onClick={onClose} disabled={isSubmitting} className="rounded-full border border-white/10 p-2 text-white/60 hover:bg-white/10"><X className="h-4 w-4" /></button></div>
            <div className="space-y-5"><label className="block"><span className="text-[10px] font-black uppercase tracking-[0.18em] text-cyan-400">Valor (R$)</span><input autoFocus type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} className="mt-2 w-full border-b-2 border-white/20 bg-transparent py-2 text-3xl font-black text-white outline-none focus:border-cyan-400" placeholder="0,00" /></label><label className="block"><span className="text-[10px] font-black uppercase tracking-[0.18em] text-cyan-400">Descrição</span><textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={500} className="mt-2 h-24 w-full resize-none rounded-2xl border border-white/10 bg-white/5 p-4 text-sm text-white outline-none focus:border-cyan-400/60" placeholder={isEntry ? 'Ex.: reforço de caixa' : 'Ex.: sangria'} /></label>{errorMessage && <p className="text-sm text-red-300">{errorMessage}</p>}<button disabled={Number(amount) <= 0 || !description.trim() || isSubmitting} onClick={() => void onConfirm({ type, amount: Number(amount), description: description.trim() })} className="flex w-full items-center justify-center gap-2 rounded-full bg-cyan-400 py-4 font-black text-cyan-950 disabled:opacity-40"><Check className="h-5 w-5" />{isSubmitting ? 'REGISTRANDO...' : 'CONFIRMAR MOVIMENTO'}</button></div>
        </motion.div>
    </motion.div>}</AnimatePresence>;
}
