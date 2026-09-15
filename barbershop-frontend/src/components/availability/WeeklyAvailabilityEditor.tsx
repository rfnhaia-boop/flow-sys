import { useEffect, useRef, useState } from 'react';
import { Check, Plus, Trash2, RotateCcw, Pencil, Copy } from 'lucide-react';
import { Button } from '../ui/Button';
import { motion, AnimatePresence } from 'framer-motion';
import type { AvailabilityDay, SetAvailabilityDay, AvailabilityPeriod } from '../../types';
import toast from 'react-hot-toast';

const DAYS: { key: string; label: string; shortLabel: string }[] = [
  { key: 'Monday', label: 'Segunda-feira', shortLabel: 'Seg' },
  { key: 'Tuesday', label: 'Terça-feira', shortLabel: 'Ter' },
  { key: 'Wednesday', label: 'Quarta-feira', shortLabel: 'Qua' },
  { key: 'Thursday', label: 'Quinta-feira', shortLabel: 'Qui' },
  { key: 'Friday', label: 'Sexta-feira', shortLabel: 'Sex' },
  { key: 'Saturday', label: 'Sábado', shortLabel: 'Sáb' },
  { key: 'Sunday', label: 'Domingo', shortLabel: 'Dom' },
];

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

interface EditableDay {
  dayOfWeek: string;
  isWorking: boolean;
  slotIntervalMinutes: number;
  periods: AvailabilityPeriod[];
  overridden: boolean;
}

const emptyDay = (dayOfWeek: string): EditableDay => ({
  dayOfWeek, isWorking: false, slotIntervalMinutes: 30, periods: [], overridden: true,
});

function fromApi(apiDays: AvailabilityDay[] | undefined, mode: 'general' | 'professional'): EditableDay[] {
  return DAYS.map(d => {
    const found = apiDays?.find(a => a.dayOfWeek === d.key);
    if (!found) return emptyDay(d.key);
    return {
      dayOfWeek: d.key,
      isWorking: found.isWorking,
      slotIntervalMinutes: found.slotIntervalMinutes,
      periods: found.periods.map(p => ({ ...p })),
      overridden: mode === 'general' ? true : found.source === 'Custom',
    };
  });
}

function validate(days: EditableDay[]): string | null {
  for (const d of days) {
    const label = DAYS.find(x => x.key === d.dayOfWeek)?.label ?? d.dayOfWeek;
    if (!d.isWorking) continue;
    if (d.periods.length === 0) return `${label}: adicione pelo menos um período ou marque como fechado.`;
    const sorted = [...d.periods].sort((a, b) => a.startTime.localeCompare(b.startTime));
    for (let i = 0; i < sorted.length; i++) {
      if (sorted[i].startTime >= sorted[i].endTime) return `${label}: horário inicial precisa ser antes do final.`;
      if (i > 0 && sorted[i].startTime < sorted[i - 1].endTime) return `${label}: períodos não podem se sobrepor.`;
    }
  }
  return null;
}

function toSetDto(schedule: EditableDay[], mode: 'general' | 'professional'): SetAvailabilityDay[] {
  const source = mode === 'general' ? schedule : schedule.filter(d => d.overridden);
  return source.map(d => ({
    dayOfWeek: d.dayOfWeek,
    isWorking: d.isWorking,
    slotIntervalMinutes: d.slotIntervalMinutes,
    periods: d.isWorking ? d.periods : [],
  }));
}

interface WeeklyAvailabilityEditorProps {
  mode: 'general' | 'professional';
  days: AvailabilityDay[] | undefined;
  isLoading?: boolean;
  saving?: boolean;
  onSave?: (days: SetAvailabilityDay[]) => void;
  onRestoreAll?: () => void;
  restoringAll?: boolean;
  hideSaveButton?: boolean;
  onChange?: (days: SetAvailabilityDay[]) => void;
}

// ─── CUSTOM TIME PICKER COMPONENT (LUXURY GLASS) ─────────────────────────────
interface TimePickerProps {
  value: string;
  onChange: (val: string) => void;
  disabled?: boolean;
}

export function LuxuryTimePicker({ value, onChange, disabled }: TimePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  
  const displayVal = value || '09:00';
  const [hour, minute] = displayVal.split(':');
  
  const hours = Array.from({ length: 24 }).map((_, i) => String(i).padStart(2, '0'));
  const minutes = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];
  
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);
  
  return (
    <div className="relative font-sans" ref={containerRef}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className="bg-transparent border-none text-white text-xs font-black tracking-wider outline-none disabled:opacity-60 cursor-pointer py-1.5 px-3 rounded-lg hover:text-[var(--gold)] hover:bg-white/[0.03] transition-all font-sans"
      >
        {displayVal}
      </button>
      
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.95 }}
            className="absolute left-1/2 -translate-x-1/2 mt-2.5 w-40 h-52 bg-zinc-950 border border-zinc-900 rounded-2xl shadow-2xl p-2.5 z-50 flex gap-2 backdrop-blur-2xl"
            style={{
              boxShadow: '0 20px 40px -10px rgba(0,0,0,0.8), 0 0 25px rgba(77, 158, 255, 0.15)'
            }}
          >
            {/* Hours Column */}
            <div className="flex-1 overflow-y-auto scrollbar-none flex flex-col gap-1 pr-1 border-r border-zinc-900/60" style={{ scrollbarWidth: 'none' }}>
              <div className="text-[8px] font-black text-zinc-550 uppercase tracking-widest text-center py-1.5 sticky top-0 bg-zinc-950">Hora</div>
              {hours.map(h => {
                const active = h === hour;
                return (
                  <button
                    key={h}
                    type="button"
                    onClick={() => {
                      onChange(`${h}:${minute || '00'}`);
                    }}
                    className="w-full py-1.5 rounded-lg text-xs font-black transition-all border-none cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--gold)' : 'transparent',
                      color: active ? '#080808' : '#a1a1aa'
                    }}
                  >
                    {h}
                  </button>
                );
              })}
            </div>
            
            {/* Minutes Column */}
            <div className="flex-1 overflow-y-auto scrollbar-none flex flex-col gap-1 pl-1" style={{ scrollbarWidth: 'none' }}>
              <div className="text-[8px] font-black text-zinc-550 uppercase tracking-widest text-center py-1.5 sticky top-0 bg-zinc-950">Min</div>
              {minutes.map(m => {
                const active = m === minute;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      onChange(`${hour || '09'}:${m}`);
                    }}
                    className="w-full py-1.5 rounded-lg text-xs font-black transition-all border-none cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--gold)' : 'transparent',
                      color: active ? '#080808' : '#a1a1aa'
                    }}
                  >
                    {m}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function WeeklyAvailabilityEditor({ mode, days, isLoading, saving, onSave, onRestoreAll, restoringAll, hideSaveButton, onChange }: WeeklyAvailabilityEditorProps) {
  const [schedule, setSchedule] = useState<EditableDay[]>(() => fromApi(days, mode));
  const pristineRef = useRef<EditableDay[]>(fromApi(days, mode));

  useEffect(() => {
    const mapped = fromApi(days, mode);
    setSchedule(mapped);
    pristineRef.current = mapped;
  }, [days, mode]);

  useEffect(() => {
    onChange?.(toSetDto(schedule, mode));
  }, [schedule, mode, onChange]);

  const updateDay = (key: string, patch: Partial<EditableDay>) =>
    setSchedule(prev => prev.map(d => d.dayOfWeek === key ? { ...d, ...patch, overridden: true } : d));

  const addPeriod = (key: string) =>
    setSchedule(prev => prev.map(d => d.dayOfWeek === key
      ? { ...d, isWorking: true, overridden: true, periods: [...d.periods, { startTime: '09:00', endTime: '18:00' }] }
      : d));

  const removePeriod = (key: string, index: number) =>
    setSchedule(prev => prev.map(d => d.dayOfWeek === key
      ? { ...d, overridden: true, periods: d.periods.filter((_, i) => i !== index) }
      : d));

  const updatePeriod = (key: string, index: number, field: keyof AvailabilityPeriod, value: string) =>
    setSchedule(prev => prev.map(d => d.dayOfWeek === key
      ? { ...d, overridden: true, periods: d.periods.map((p, i) => i === index ? { ...p, [field]: value } : p) }
      : d));

  const restoreDay = (key: string) => {
    const original = pristineRef.current.find(d => d.dayOfWeek === key);
    setSchedule(prev => prev.map(d => d.dayOfWeek === key
      ? { ...(original ?? emptyDay(key)), overridden: false }
      : d));
  };

  const personalizeDay = (key: string) =>
    setSchedule(prev => prev.map(d => d.dayOfWeek === key ? { ...d, overridden: true } : d));

  const copyDayToAllOpen = (key: string) => {
    const source = schedule.find(d => d.dayOfWeek === key);
    if (!source) return;
    setSchedule(prev => prev.map(d => (d.dayOfWeek !== key && d.isWorking)
      ? { ...d, overridden: true, slotIntervalMinutes: source.slotIntervalMinutes, periods: source.periods.map(p => ({ ...p })) }
      : d));
    toast.success('Horários copiados para todos os outros dias abertos!');
  };

  const [replicateTargetDays, setReplicateTargetDays] = useState<string[]>(
    WEEKDAYS.filter(d => d !== 'Monday')
  );

  const toggleReplicateTargetDay = (key: string) =>
    setReplicateTargetDays(prev => prev.includes(key) ? prev.filter(d => d !== key) : [...prev, key]);

  const copyMondayToSelectedDays = () => {
    const monday = schedule.find(d => d.dayOfWeek === 'Monday');
    if (!monday) return;
    if (replicateTargetDays.length === 0) { toast.error('Selecione ao menos um dia para replicar.'); return; }
    setSchedule(prev => prev.map(d => replicateTargetDays.includes(d.dayOfWeek) && d.dayOfWeek !== 'Monday'
      ? { ...d, overridden: true, isWorking: monday.isWorking, slotIntervalMinutes: monday.slotIntervalMinutes, periods: monday.periods.map(p => ({ ...p })) }
      : d));
    toast.success('Horário da segunda-feira replicado para os dias selecionados!');
  };

  const handleSave = () => {
    const error = validate(schedule);
    if (error) { toast.error(error); return; }
    onSave?.(toSetDto(schedule, mode));
  };

  if (isLoading) return (
    <div className="flex items-center justify-center py-12">
      <div className="w-6 h-6 border-2 border-[var(--gold)] border-t-transparent rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="space-y-4 font-sans">
      {mode === 'professional' && onRestoreAll && (
        <div className="flex justify-end mb-2">
          <button
            type="button"
            onClick={onRestoreAll}
            disabled={restoringAll}
            className="text-[10px] font-black uppercase tracking-widest text-zinc-550 hover:text-white flex items-center gap-1.5 disabled:opacity-50 cursor-pointer transition-colors"
          >
            <RotateCcw size={12} />
            <span>Restaurar tudo (herdar barbearia)</span>
          </button>
        </div>
      )}

      <div className="space-y-4 mb-6">
        {schedule.map(day => {
          const label = DAYS.find(d => d.key === day.dayOfWeek)?.label ?? day.dayOfWeek;
          const isInheritedReadOnly = mode === 'professional' && !day.overridden;

          return (
            <motion.div
              key={day.dayOfWeek}
              whileHover={{ y: -1 }}
              className="rounded-[26px] bg-zinc-950/60 border border-zinc-900 p-5 backdrop-blur-xl shadow-xl flex flex-col gap-4 relative overflow-hidden transition-all duration-300 font-sans"
              style={{
                borderColor: day.isWorking ? 'rgba(77, 158, 255, 0.25)' : undefined,
                opacity: day.isWorking ? 1 : 0.65,
                boxShadow: day.isWorking ? '0 10px 25px -5px rgba(77, 158, 255, 0.04)' : 'none'
              }}
            >
              <div className="absolute top-0 left-[20%] right-[20%] h-[1px]" style={{
                background: day.isWorking ? 'linear-gradient(90deg, transparent, rgba(77, 158, 255, 0.2), transparent)' : 'none',
              }} />

              {/* Day Header Row */}
              <div className="flex items-center justify-between gap-4 flex-wrap z-10 font-sans">
                <div className="flex items-center gap-3.5 flex-wrap">
                  {!isInheritedReadOnly && (
                    <div
                      onClick={() => updateDay(day.dayOfWeek, { isWorking: !day.isWorking })}
                      className="relative w-11 h-6 rounded-full transition-colors flex-shrink-0 cursor-pointer p-0.5"
                      style={{
                        backgroundColor: day.isWorking ? 'var(--gold)' : '#27272a'
                      }}
                    >
                      <motion.span
                        layout
                        className="block w-5 h-5 bg-white rounded-full shadow-lg"
                        animate={{ x: day.isWorking ? 20 : 0 }}
                        transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                      />
                    </div>
                  )}
                  
                  <span className="font-black text-white text-sm sm:text-base uppercase tracking-wider font-sans">{label}</span>
                  
                  <span className={`text-[9px] px-2.5 py-1 rounded-full font-black uppercase tracking-widest font-sans border ${
                    day.isWorking 
                      ? 'bg-green-500/10 text-green-400 border-green-500/20' 
                      : 'bg-zinc-900 text-zinc-550 border-zinc-850'
                  }`}>
                    {day.isWorking ? 'Aberto' : 'Fechado'}
                  </span>
                  
                  {mode === 'professional' && (
                    <span className={`text-[9px] px-2.5 py-1 rounded-full font-black uppercase tracking-widest font-sans border ${
                      day.overridden 
                        ? 'bg-blue-500/10 text-blue-400 border-blue-500/20' 
                        : 'bg-zinc-900 text-zinc-550 border-zinc-850'
                    }`}>
                      {day.overridden ? 'Personalizado' : 'Herdado'}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {mode === 'professional' && day.overridden && (
                    <button type="button" onClick={() => restoreDay(day.dayOfWeek)} title="Restaurar herdado" className="w-8 h-8 rounded-xl bg-zinc-900/60 border border-zinc-850 hover:border-zinc-700 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer transition-colors shadow-md">
                      <RotateCcw size={13} />
                    </button>
                  )}
                  {mode === 'professional' && !day.overridden && (
                    <button type="button" onClick={() => personalizeDay(day.dayOfWeek)} className="text-[10px] font-black uppercase tracking-widest text-[var(--gold)] hover:text-[#82BFFF] flex items-center gap-1.5 cursor-pointer bg-transparent border-none">
                      <Pencil size={11} /> Personalizar
                    </button>
                  )}
                  {day.isWorking && !isInheritedReadOnly && (
                    <button type="button" onClick={() => copyDayToAllOpen(day.dayOfWeek)} title="Copiar horários para os outros dias" className="w-8 h-8 rounded-xl bg-zinc-900/60 border border-zinc-850 hover:border-zinc-700 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer transition-colors shadow-md">
                      <Copy size={13} />
                    </button>
                  )}
                </div>
              </div>

              {/* Day Periods Edit List */}
              {day.isWorking && (
                <div className="mt-2 space-y-3 pl-0 sm:pl-1 border-l-2 border-zinc-900/80 pt-1 font-sans">
                  {day.periods.map((p, i) => (
                    <div key={i} className="flex items-center gap-3.5 flex-wrap">
                      <div className="flex items-center gap-1 bg-zinc-950/70 border border-zinc-900 rounded-xl px-2 py-1 shadow-inner">
                        <LuxuryTimePicker
                          value={p.startTime}
                          disabled={isInheritedReadOnly}
                          onChange={val => updatePeriod(day.dayOfWeek, i, 'startTime', val)}
                        />
                        <span className="text-[10px] font-black text-zinc-650 uppercase tracking-widest font-sans px-1">às</span>
                        <LuxuryTimePicker
                          value={p.endTime}
                          disabled={isInheritedReadOnly}
                          onChange={val => updatePeriod(day.dayOfWeek, i, 'endTime', val)}
                        />
                      </div>

                      {!isInheritedReadOnly && (
                        <button type="button" onClick={() => removePeriod(day.dayOfWeek, i)} className="w-8 h-8 rounded-xl bg-zinc-900/60 border border-zinc-850 hover:border-red-500/20 hover:bg-red-500/5 text-zinc-600 hover:text-red-400 flex items-center justify-center cursor-pointer transition-all shadow-md">
                          <Trash2 size={13} />
                        </button>
                      )}

                      {i === 0 && (
                        <div className="flex items-center gap-2 bg-zinc-950/70 border border-zinc-900 rounded-xl px-3 py-1.5 shadow-inner font-sans">
                          <label className="text-[10px] font-black text-zinc-550 uppercase tracking-widest font-sans">Intervalo</label>
                          <select
                            value={day.slotIntervalMinutes} disabled={isInheritedReadOnly}
                            onChange={e => updateDay(day.dayOfWeek, { slotIntervalMinutes: Number(e.target.value) })}
                            className="bg-transparent border-none text-white text-xs font-black outline-none disabled:opacity-60 cursor-pointer"
                          >
                            {[15, 20, 30, 45, 60].map(m => <option key={m} value={m} className="bg-zinc-950 text-white font-sans">{m} min</option>)}
                          </select>
                        </div>
                      )}
                    </div>
                  ))}
                  
                  {!isInheritedReadOnly && (
                    <button
                      type="button"
                      onClick={() => addPeriod(day.dayOfWeek)}
                      className="text-[9.5px] font-black uppercase tracking-widest text-[var(--gold)] hover:text-[#82BFFF] flex items-center gap-1.5 mt-2.5 cursor-pointer bg-transparent border-none"
                    >
                      <Plus size={13} /> Adicionar período (ex: tarde, pós-almoço)
                    </button>
                  )}
                </div>
              )}
            </motion.div>
          );
        })}
      </div>

      {/* Action Banner */}
      <div className="rounded-[26px] bg-[var(--gold-soft)] border border-[var(--gold-line)] p-5 flex flex-col gap-4 shadow-xl backdrop-blur-xl relative overflow-hidden font-sans">
        <div className="absolute top-0 left-[20%] right-[20%] h-[1px]" style={{
          background: 'linear-gradient(90deg, transparent, rgba(77, 158, 255, 0.25), transparent)',
        }} />
        <div className="flex items-center justify-between gap-4 flex-wrap font-sans">
          <div className="font-sans">
            <p className="text-xs font-black text-white uppercase tracking-wider font-sans">Copiar Agenda</p>
            <p className="text-[11px] text-zinc-400 mt-1 font-sans leading-relaxed">Duplica os horários configurados na Segunda-feira para os dias selecionados abaixo.</p>
          </div>
          <button
            type="button"
            onClick={copyMondayToSelectedDays}
            className="px-4.5 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest text-white bg-zinc-950/80 border border-zinc-900 hover:border-zinc-800 hover:bg-zinc-900 transition-all flex items-center gap-1.5 cursor-pointer shadow-md"
          >
            <Check size={13} style={{ color: 'var(--gold)' }} />
            <span>Replicar</span>
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap font-sans">
          {DAYS.filter(d => d.key !== 'Monday').map(d => {
            const checked = replicateTargetDays.includes(d.key);
            return (
              <button
                key={d.key}
                type="button"
                onClick={() => toggleReplicateTargetDay(d.key)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest cursor-pointer border transition-all shadow-inner"
                style={{
                  backgroundColor: checked ? 'var(--gold)' : 'rgba(9,9,11,0.7)',
                  color: checked ? '#080808' : '#a1a1aa',
                  borderColor: checked ? 'var(--gold)' : 'rgba(39,39,42,0.8)'
                }}
              >
                {checked && <Check size={11} />}
                {d.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {!hideSaveButton && (
        <motion.button
          whileHover={{ scale: 1.015 }}
          whileTap={{ scale: 0.985 }}
          onClick={handleSave}
          disabled={saving}
          className="w-full py-4 rounded-xl text-xs font-black uppercase tracking-widest text-black flex items-center justify-center gap-2 cursor-pointer shadow-lg hover:shadow-[var(--gold)]/10 transition-all border-none"
          style={{
            background: 'linear-gradient(135deg, var(--gold), var(--gold-deep))',
            boxShadow: '0 10px 25px -5px rgba(77, 158, 255, 0.25)'
          }}
        >
          <Check size={16} /> 
          <span>{saving ? 'Gravando...' : 'Gravar Horários Semanais'}</span>
        </motion.button>
      )}
    </div>
  );
}