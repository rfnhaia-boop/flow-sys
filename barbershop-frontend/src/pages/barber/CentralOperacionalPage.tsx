import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Banknote, Landmark, LockKeyhole, Minus, Plus, RefreshCw, Square, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import { operationalJourneyApi } from '../../api/services';
import { getErrorMessage } from '../../api/client';
import type { ClosedOperationalJourney, OperationalCashMovementType } from '../../types/operationalJourney';

const money = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const keys = { current: ['operational-journey', 'current'], summary: ['operational-journey', 'summary'], movements: ['operational-journey', 'movements'] } as const;

export function CentralOperacionalPage() {
  const qc = useQueryClient();
  const [openingCash, setOpeningCash] = useState('0');
  const [openingNotes, setOpeningNotes] = useState('');
  const [movement, setMovement] = useState<OperationalCashMovementType | null>(null);
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [ending, setEnding] = useState(false);
  const [countedCash, setCountedCash] = useState('');
  const [closingJustification, setClosingJustification] = useState('');
  const [ended, setEnded] = useState<ClosedOperationalJourney | null>(null);

  const journey = useQuery({ queryKey: keys.current, queryFn: operationalJourneyApi.getCurrent, refetchInterval: query => query.state.data ? 30000 : false });
  const active = journey.data ?? null;
  const summary = useQuery({ queryKey: keys.summary, queryFn: operationalJourneyApi.getSummary, enabled: !!active });
  const movements = useQuery({ queryKey: keys.movements, queryFn: operationalJourneyApi.getCashMovements, enabled: !!active });
  const refresh = () => void qc.invalidateQueries({ queryKey: ['operational-journey'] });

  const open = useMutation({
    mutationFn: () => operationalJourneyApi.open({ openingCashAmount: Number(openingCash) || 0, openingNotes: openingNotes || undefined }),
    onSuccess: () => { toast.success('Jornada iniciada.'); refresh(); },
    onError: error => toast.error(getErrorMessage(error, 'Não foi possível iniciar a jornada.')),
  });
  const addMovement = useMutation({
    mutationFn: () => operationalJourneyApi.createCashMovement({ type: movement!, amount: Number(amount), description }),
    onSuccess: () => { toast.success('Movimento registrado.'); setMovement(null); setAmount(''); setDescription(''); refresh(); },
    onError: error => toast.error(getErrorMessage(error, 'Não foi possível registrar o movimento.')),
  });
  const close = useMutation({
    mutationFn: () => operationalJourneyApi.close({ countedCashAmount: Number(countedCash), closingJustification: closingJustification || undefined }),
    onSuccess: result => { setEnded(result); setEnding(false); toast.success('Jornada encerrada.'); refresh(); },
    onError: error => toast.error(getErrorMessage(error, 'Não foi possível encerrar a jornada.')),
  });

  if (journey.isLoading) return <Loading />;
  if (journey.isError) return <ErrorState onRetry={refresh} />;

  if (!active) return (
    <main className="min-h-screen pt-24 pb-16 px-4 sm:px-6 font-sans">
      <div className="max-w-xl mx-auto rounded-[32px] bg-zinc-950/75 border border-zinc-900 p-7 sm:p-9 shadow-2xl">
        <Link to="/recepcao" className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-widest text-zinc-500 hover:text-white"><ArrowLeft size={14} /> Recepção</Link>
        <div className="mt-8 text-center"><div className="w-16 h-16 mx-auto rounded-2xl bg-[#4D9EFF]/10 border border-[#4D9EFF]/25 text-[#82BFFF] grid place-items-center"><LockKeyhole size={27} /></div>
          <h1 className="mt-5 text-2xl font-black uppercase tracking-wider text-white">Abrir Central</h1><p className="mt-2 text-sm text-zinc-500">Informe o caixa inicial para começar a operação do dia.</p></div>
        <div className="mt-8 space-y-5"><Field label="Caixa inicial (R$)" value={openingCash} onChange={setOpeningCash} type="number" /><Field label="Observação (opcional)" value={openingNotes} onChange={setOpeningNotes} />
          <button onClick={() => open.mutate()} disabled={open.isPending} className="w-full rounded-2xl py-4 text-xs font-black uppercase tracking-widest text-black disabled:opacity-50" style={{ background: 'linear-gradient(135deg, var(--gold), var(--gold-deep))' }}>{open.isPending ? 'Iniciando...' : 'Iniciar operação'}</button>
        </div>
      </div>
    </main>
  );

  const total = summary.data;
  return <main className="min-h-screen pt-24 pb-16 px-4 sm:px-6 font-sans"><div className="max-w-6xl mx-auto space-y-6">
    <header className="flex flex-wrap items-center justify-between gap-4"><div><Link to="/recepcao" className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-zinc-500 hover:text-white"><ArrowLeft size={13}/> Recepção</Link><h1 className="mt-2 text-2xl sm:text-3xl font-black uppercase tracking-wider text-white">Central Operacional</h1><p className="mt-1 text-xs text-zinc-500">Jornada iniciada às {new Date(active.openedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</p></div><div className="flex gap-2"><button onClick={refresh} className="p-3 rounded-xl bg-zinc-950/70 border border-zinc-900 text-zinc-400 hover:text-white"><RefreshCw size={15}/></button><button onClick={() => setEnding(true)} className="flex items-center gap-2 px-4 rounded-xl border border-red-500/25 bg-red-500/10 text-red-300 text-xs font-black uppercase tracking-wider"><Square size={14}/> Encerrar</button></div></header>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5"><Metric label="Caixa esperado" value={money(total?.expectedCashAmount ?? 0)} icon={<Banknote size={17}/>} color="#10b981"/><Metric label="Entradas" value={money(total?.totalEntries ?? 0)} icon={<Plus size={17}/>} color="#4D9EFF"/><Metric label="Retiradas" value={money(total?.totalWithdrawals ?? 0)} icon={<Minus size={17}/>} color="#f59e0b"/><Metric label="Clientes atendidos" value={String(total?.customersServed ?? 0)} icon={<Users size={17}/>} color="#8b5cf6"/></div>
    <section className="grid lg:grid-cols-[1.2fr_.8fr] gap-6"><div className="rounded-[28px] bg-zinc-950/65 border border-zinc-900 p-5 sm:p-6"><div className="flex items-center justify-between"><h2 className="text-xs font-black uppercase tracking-widest text-white">Movimentos do caixa</h2><Landmark size={17} className="text-[#82BFFF]"/></div><div className="mt-5 space-y-2">{movements.data?.length ? movements.data.map(item => <div key={item.id} className="flex items-center justify-between gap-3 rounded-2xl bg-white/[.03] border border-white/[.05] px-4 py-3"><div><p className="text-sm font-bold text-white">{item.description}</p><p className="text-[10px] uppercase tracking-wider text-zinc-500">{item.type === 'ENTRY' ? 'Entrada' : 'Retirada'} · {new Date(item.createdAt).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}</p></div><strong className={item.type === 'ENTRY' ? 'text-emerald-400' : 'text-red-300'}>{item.type === 'ENTRY' ? '+' : '−'} {money(item.amount)}</strong></div>) : <p className="py-8 text-center text-sm text-zinc-600">Nenhum movimento registrado.</p>}</div></div>
      <div className="rounded-[28px] bg-zinc-950/65 border border-zinc-900 p-5 sm:p-6"><h2 className="text-xs font-black uppercase tracking-widest text-white">Novo movimento</h2><div className="mt-5 grid grid-cols-2 gap-3"><Action title="Entrada" icon={<Plus size={18}/>} color="emerald" onClick={() => setMovement('ENTRY')}/><Action title="Retirada" icon={<Minus size={18}/>} color="red" onClick={() => setMovement('WITHDRAWAL')}/></div><div className="mt-6 border-t border-zinc-900 pt-5 text-xs text-zinc-500 space-y-2"><p>Caixa inicial: <b className="text-zinc-200">{money(total?.openingCashAmount ?? active.openingCashAmount)}</b></p><p>Atendimentos: <b className="text-zinc-200">{total?.totalAppointments ?? 0}</b></p><p>Profissionais ativos: <b className="text-zinc-200">{total?.professionalsActive ?? 0}</b></p></div></div></section>
  </div>{movement && <Dialog title={movement === 'ENTRY' ? 'Registrar entrada' : 'Registrar retirada'} onClose={() => setMovement(null)}><Field label="Valor (R$)" value={amount} onChange={setAmount} type="number"/><Field label="Descrição" value={description} onChange={setDescription}/><button disabled={!amount || !description || addMovement.isPending} onClick={() => addMovement.mutate()} className="w-full rounded-xl py-3 bg-[#4D9EFF] text-black text-xs font-black uppercase disabled:opacity-40">{addMovement.isPending ? 'Salvando...' : 'Confirmar'}</button></Dialog>}{ending && <Dialog title="Encerrar jornada" onClose={() => setEnding(false)}><Field label="Caixa contado (R$)" value={countedCash} onChange={setCountedCash} type="number"/><Field label="Justificativa (obrigatória se houver diferença)" value={closingJustification} onChange={setClosingJustification}/><button disabled={!countedCash || close.isPending} onClick={() => close.mutate()} className="w-full rounded-xl py-3 bg-red-500 text-white text-xs font-black uppercase disabled:opacity-40">{close.isPending ? 'Encerrando...' : 'Encerrar jornada'}</button></Dialog>}{ended && <Dialog title="Jornada encerrada" onClose={() => setEnded(null)}><p className="text-sm text-zinc-400">Caixa contado: <b className="text-white">{money(ended.countedCashAmount)}</b></p><p className="text-sm text-zinc-400">Diferença: <b className="text-white">{money(ended.cashDifference)}</b></p></Dialog>}</main>;
}

function Field({ label, value, onChange, type = 'text' }: { label: string; value: string; onChange: (value: string) => void; type?: string }) { return <label className="block text-[10px] font-black uppercase tracking-widest text-zinc-500">{label}<input type={type} value={value} min={type === 'number' ? '0' : undefined} onChange={e => onChange(e.target.value)} className="mt-2 w-full rounded-xl bg-white/[.04] border border-zinc-800 px-4 py-3 text-sm text-white outline-none focus:border-[#4D9EFF]" /></label>; }
function Metric({ label, value, icon, color }: { label: string; value: string; icon: React.ReactNode; color: string }) { return <div className="rounded-[24px] bg-zinc-950/65 border border-zinc-900 p-4"><div style={{ color }} className="mb-3">{icon}</div><p className="text-lg font-black text-white">{value}</p><p className="mt-1 text-[9px] font-black uppercase tracking-widest" style={{color}}>{label}</p></div>; }
function Action({ title, icon, color, onClick }: { title: string; icon: React.ReactNode; color: 'emerald' | 'red'; onClick: () => void }) { const classes=color==='emerald'?'border-emerald-500/20 bg-emerald-500/10 text-emerald-300':'border-red-500/20 bg-red-500/10 text-red-300'; return <button onClick={onClick} className={`rounded-2xl border p-4 text-xs font-black uppercase tracking-wider ${classes}`}>{icon}<span className="block mt-2">{title}</span></button>; }
function Dialog({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) { return <div className="fixed inset-0 z-[100] grid place-items-center p-4 bg-black/75 backdrop-blur-sm"><div className="w-full max-w-md rounded-[28px] bg-zinc-950 border border-zinc-800 p-6 space-y-5 shadow-2xl"><div className="flex justify-between items-center"><h2 className="text-sm font-black uppercase tracking-wider text-white">{title}</h2><button onClick={onClose} className="text-zinc-500 hover:text-white">×</button></div>{children}</div></div>; }
function Loading() { return <div className="min-h-screen grid place-items-center"><div className="w-8 h-8 rounded-full border-4 border-[#4D9EFF] border-t-transparent animate-spin" /></div>; }
function ErrorState({ onRetry }: { onRetry: () => void }) { return <div className="min-h-screen grid place-items-center text-center px-4"><div><p className="text-red-300">Não foi possível carregar a Central Operacional.</p><button onClick={onRetry} className="mt-4 rounded-xl bg-[#4D9EFF] px-5 py-3 text-xs font-black text-black">Tentar novamente</button></div></div>; }
