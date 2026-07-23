import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarOff, Ban, Plus, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { dayOffApi, scheduleBlockApi } from '../../api/services';
import type { DayOff, ScheduleBlock } from '../../types';
import { LuxuryTimePicker } from './WeeklyAvailabilityEditor';

interface Props {
  mode: 'general' | 'professional';
  professionalId?: string;
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'UTC' });
}

function fmtDateTime(iso: string) {
  const d = new Date(iso);
  return `${d.toLocaleDateString('pt-BR')} ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
}

export function SchedulingExceptionsPanel({ mode, professionalId }: Props) {
  return (
    <div className="space-y-8 font-sans">
      <DayOffSection mode={mode} professionalId={professionalId} />
      <ScheduleBlockSection mode={mode} professionalId={professionalId} />
    </div>
  );
}

function DayOffSection({ mode, professionalId }: Props) {
  const qc = useQueryClient();
  const queryKey = ['dayoffs', mode, professionalId];
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [reason, setReason] = useState('');

  const { data = [], isLoading } = useQuery({
    queryKey,
    queryFn: () => mode === 'general' ? dayOffApi.getGeneral() : dayOffApi.getProfessional(professionalId!),
    enabled: mode === 'general' || !!professionalId,
  });

  const createMutation = useMutation({
    mutationFn: () => {
      const dto = { dateFrom, dateTo: dateTo || null, reason: reason || null };
      return mode === 'general' ? dayOffApi.createGeneral(dto) : dayOffApi.createProfessional(professionalId!, dto);
    },
    onSuccess: () => {
      toast.success('Folga/férias adicionada.');
      setDateFrom(''); setDateTo(''); setReason('');
      qc.invalidateQueries({ queryKey });
    },
    onError: (err: any) => toast.error(err?.response?.data || 'Erro ao adicionar.'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => dayOffApi.delete(id),
    onSuccess: () => { toast.success('Removido.'); qc.invalidateQueries({ queryKey }); },
    onError: () => toast.error('Erro ao remover.'),
  });

  return (
    <div className="space-y-3.5">
      <div className="flex items-center gap-2">
        <CalendarOff size={16} style={{ color: 'var(--gold)' }} />
        <h3 className="text-sm font-black text-white uppercase tracking-wider font-sans">Folgas e férias</h3>
      </div>
      <p className="text-[11px] text-zinc-400 font-sans leading-relaxed">
        {mode === 'general'
          ? 'Fecha a barbearia inteira nas datas escolhidas (feriado, folga coletiva). Um único dia ou um intervalo (férias).'
          : 'Só esse profissional fica de folga/férias nas datas escolhidas — o resto da equipe continua atendendo normalmente.'}
      </p>

      <div className="flex items-end gap-3.5 flex-wrap bg-zinc-950/60 border border-zinc-900 rounded-[28px] p-5 backdrop-blur-xl shadow-xl relative overflow-hidden font-sans">
        <div className="absolute top-0 left-[20%] right-[20%] h-[1px]" style={{
          background: 'linear-gradient(90deg, transparent, rgba(77, 158, 255, 0.15), transparent)',
        }} />

        <div className="flex-1 min-w-[120px] font-sans">
          <label className="block text-[10px] font-black text-zinc-550 mb-1.5 uppercase tracking-widest font-sans">De</label>
          <input
            type="date"
            value={dateFrom}
            onChange={e => setDateFrom(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-900 bg-zinc-950/70 text-white placeholder-zinc-700 outline-none text-xs focus:border-[var(--gold)] focus:ring-4 focus:ring-[#4D9EFF]/10 transition-all font-sans font-black tracking-wider cursor-pointer"
          />
        </div>

        <div className="flex-1 min-w-[120px] font-sans">
          <label className="block text-[10px] font-black text-zinc-550 mb-1.5 uppercase tracking-widest font-sans">Até (opcional)</label>
          <input
            type="date"
            value={dateTo}
            onChange={e => setDateTo(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-900 bg-zinc-950/70 text-white placeholder-zinc-700 outline-none text-xs focus:border-[var(--gold)] focus:ring-4 focus:ring-[#4D9EFF]/10 transition-all font-sans font-black tracking-wider cursor-pointer"
          />
        </div>

        <div className="flex-[2] min-w-[180px] font-sans">
          <label className="block text-[10px] font-black text-zinc-550 mb-1.5 uppercase tracking-widest font-sans">Motivo (opcional)</label>
          <input
            type="text"
            value={reason}
            onChange={e => setReason(e.target.value)}
            placeholder="Feriado, férias..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-900 bg-zinc-950/70 text-white placeholder-zinc-700 outline-none text-xs focus:border-[var(--gold)] focus:ring-4 focus:ring-[#4D9EFF]/10 transition-all font-sans"
          />
        </div>

        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          type="button"
          disabled={!dateFrom || createMutation.isPending}
          onClick={() => createMutation.mutate()}
          className="px-5 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest text-black flex items-center gap-1.5 cursor-pointer shadow-md disabled:opacity-40 transition-all border-none font-sans"
          style={{ background: 'linear-gradient(135deg, var(--gold), var(--gold-deep))' }}
        >
          <Plus size={13} className="stroke-[3]" /> 
          <span>Adicionar</span>
        </motion.button>
      </div>

      {isLoading ? (
        <p className="text-xs text-zinc-500 font-sans italic">Carregando...</p>
      ) : !data || data.length === 0 ? (
        <div className="rounded-[22px] bg-zinc-950/40 border border-zinc-900/80 p-5 text-center font-sans">
          <p className="text-xs text-zinc-500 font-sans">Nenhuma folga ou férias cadastrada.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-sans">
          <AnimatePresence>
            {data.map((d: DayOff, idx: number) => (
              <motion.div
                key={d.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.2, delay: idx * 0.03 }}
                className="flex items-center justify-between gap-3.5 rounded-2xl px-4 py-3 bg-zinc-950/70 border border-zinc-900 shadow-md hover:border-zinc-850 transition-colors duration-300 font-sans"
              >
                <div>
                  <p className="text-xs font-black text-white uppercase tracking-wider font-sans">
                    {d.dateFrom === d.dateTo ? fmtDate(d.dateFrom) : `${fmtDate(d.dateFrom)} às ${fmtDate(d.dateTo)}`}
                  </p>
                  {d.reason && <p className="text-[10px] text-zinc-500 font-medium font-sans mt-0.5">{d.reason}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => deleteMutation.mutate(d.id)}
                  disabled={deleteMutation.isPending}
                  className="w-8 h-8 rounded-lg bg-zinc-900/60 border border-zinc-850 hover:border-red-500/20 hover:bg-red-500/5 text-zinc-600 hover:text-red-400 flex items-center justify-center cursor-pointer transition-all shadow-md"
                >
                  <Trash2 size={13} />
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}

function ScheduleBlockSection({ mode, professionalId }: Props) {
  const qc = useQueryClient();
  const queryKey = ['scheduleblocks', mode, professionalId];
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [reason, setReason] = useState('');

  const { data = [], isLoading } = useQuery({
    queryKey,
    queryFn: () => mode === 'general' ? scheduleBlockApi.getGeneral() : scheduleBlockApi.getProfessional(professionalId!),
    enabled: mode === 'general' || !!professionalId,
  });

  const createMutation = useMutation({
    mutationFn: () => {
      const startAt = new Date(`${date}T${startTime}`).toISOString();
      const endAt = new Date(`${date}T${endTime}`).toISOString();
      const dto = { startAt, endAt, reason: reason || null };
      return mode === 'general' ? scheduleBlockApi.createGeneral(dto) : scheduleBlockApi.createProfessional(professionalId!, dto);
    },
    onSuccess: () => {
      toast.success('Bloqueio adicionado.');
      setDate(''); setStartTime(''); setEndTime(''); setReason('');
      qc.invalidateQueries({ queryKey });
    },
    onError: (err: any) => toast.error(err?.response?.data || 'Erro ao adicionar.'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => scheduleBlockApi.delete(id),
    onSuccess: () => { toast.success('Removido.'); qc.invalidateQueries({ queryKey }); },
    onError: () => toast.error('Erro ao remover.'),
  });

  return (
    <div className="space-y-3.5 pt-4 border-t border-zinc-900">
      <div className="flex items-center gap-2">
        <Ban size={16} style={{ color: 'var(--gold)' }} />
        <h3 className="text-sm font-black text-white uppercase tracking-wider font-sans">Bloqueios de horário</h3>
      </div>
      <p className="text-[11px] text-zinc-400 font-sans leading-relaxed">
        Reserva um pedaço específico do dia sem ser um atendimento real (reunião, manutenção, compromisso pessoal).
      </p>

      <div className="flex items-end gap-3.5 flex-wrap bg-zinc-950/60 border border-zinc-900 rounded-[28px] p-5 backdrop-blur-xl shadow-xl relative overflow-hidden font-sans">
        <div className="absolute top-0 left-[20%] right-[20%] h-[1px]" style={{
          background: 'linear-gradient(90deg, transparent, rgba(77, 158, 255, 0.15), transparent)',
        }} />

        <div className="flex-1 min-w-[120px] font-sans">
          <label className="block text-[10px] font-black text-zinc-550 mb-1.5 uppercase tracking-widest font-sans">Data</label>
          <input
            type="date"
            value={date}
            onChange={e => setDate(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-900 bg-zinc-950/70 text-white placeholder-zinc-700 outline-none text-xs focus:border-[var(--gold)] focus:ring-4 focus:ring-[#4D9EFF]/10 transition-all font-sans font-black tracking-wider cursor-pointer"
          />
        </div>

        <div className="flex-1 min-w-[100px] font-sans">
          <label className="block text-[10px] font-black text-zinc-550 mb-1.5 uppercase tracking-widest font-sans">Das</label>
          <div className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-900 bg-zinc-950/70 text-white outline-none flex justify-center shadow-inner">
            <LuxuryTimePicker
              value={startTime || '09:00'}
              onChange={val => setStartTime(val)}
            />
          </div>
        </div>

        <div className="flex-1 min-w-[100px] font-sans">
          <label className="block text-[10px] font-black text-zinc-550 mb-1.5 uppercase tracking-widest font-sans">Até</label>
          <div className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-900 bg-zinc-950/70 text-white outline-none flex justify-center shadow-inner">
            <LuxuryTimePicker
              value={endTime || '18:00'}
              onChange={val => setEndTime(val)}
            />
          </div>
        </div>

        <div className="flex-[2] min-w-[180px] font-sans">
          <label className="block text-[10px] font-black text-zinc-550 mb-1.5 uppercase tracking-widest font-sans">Motivo (opcional)</label>
          <input
            type="text"
            value={reason}
            onChange={e => setReason(e.target.value)}
            placeholder="Reunião, manutenção..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-900 bg-zinc-950/70 text-white placeholder-zinc-700 outline-none text-xs focus:border-[var(--gold)] focus:ring-4 focus:ring-[#4D9EFF]/10 transition-all font-sans"
          />
        </div>

        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          type="button"
          disabled={!date || !startTime || !endTime || createMutation.isPending}
          onClick={() => createMutation.mutate()}
          className="px-5 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest text-black flex items-center gap-1.5 cursor-pointer shadow-md disabled:opacity-40 transition-all border-none font-sans"
          style={{ background: 'linear-gradient(135deg, var(--gold), var(--gold-deep))' }}
        >
          <Plus size={13} className="stroke-[3]" /> 
          <span>Adicionar</span>
        </motion.button>
      </div>

      {isLoading ? (
        <p className="text-xs text-zinc-500 font-sans italic">Carregando...</p>
      ) : !data || data.length === 0 ? (
        <div className="rounded-[22px] bg-zinc-950/40 border border-zinc-900/80 p-5 text-center font-sans">
          <p className="text-xs text-zinc-500 font-sans">Nenhum bloqueio cadastrado.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-sans">
          <AnimatePresence>
            {data.map((b: ScheduleBlock, idx: number) => (
              <motion.div
                key={b.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.2, delay: idx * 0.03 }}
                className="flex items-center justify-between gap-3.5 rounded-2xl px-4 py-3 bg-zinc-950/70 border border-zinc-900 shadow-md hover:border-zinc-850 transition-colors duration-300 font-sans"
              >
                <div>
                  <p className="text-xs font-black text-white uppercase tracking-wider font-sans">
                    {fmtDateTime(b.startAt)} até {new Date(b.endAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                  </p>
                  {b.reason && <p className="text-[10px] text-zinc-550 font-medium font-sans mt-0.5">{b.reason}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => deleteMutation.mutate(b.id)}
                  disabled={deleteMutation.isPending}
                  className="w-8 h-8 rounded-lg bg-zinc-900/60 border border-zinc-850 hover:border-red-500/20 hover:bg-red-500/5 text-zinc-600 hover:text-red-400 flex items-center justify-center cursor-pointer transition-all shadow-md"
                >
                  <Trash2 size={13} />
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
