'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { X, User, Package, ArrowLeft } from 'lucide-react';
import { api } from '@/api/client';
import { appointmentsApi } from '@/api/services';
import { getErrorMessage } from '@/api/client';
import toast from 'react-hot-toast';
import type { OperationalAttendance } from '@/types/operational-domain';

// Ações Rápidas / Venda Rápida — venda de produto sempre precisa de um atendimento InProgress
// pra vincular (não existe venda avulsa no backend), por isso o primeiro passo é escolher
// PRA QUEM está vendendo entre os atendimentos em andamento agora.
interface Props {
  barberProfileId: string;
  operations: OperationalAttendance[];
  onClose: () => void;
  onSold: () => void;
}

export function VendaRapidaModal({ barberProfileId, operations, onClose, onSold }: Props) {
  const [targetId, setTargetId] = useState<string | null>(operations.length === 1 ? operations[0].id : null);
  const [search, setSearch] = useState('');
  const qc = useQueryClient();

  const { data: products, isLoading } = useQuery<{ id: string; name: string; price: number; stock: number; imageUrl?: string }[]>({
    queryKey: ['store-products', barberProfileId],
    queryFn: () => api.get('/store/products', { params: { barberProfileId } }).then(r => r.data),
    enabled: !!targetId,
  });

  const sellMutation = useMutation({
    mutationFn: (productId: string) => appointmentsApi.sellProduct(targetId!, productId),
    onSuccess: () => {
      toast.success('Produto vendido!');
      qc.invalidateQueries({ queryKey: ['store-products'] });
      onSold();
    },
    onError: (err: unknown) => toast.error(getErrorMessage(err, 'Erro ao vender produto.')),
  });

  const target = operations.find(o => o.id === targetId) ?? null;
  const filtered = (products || []).filter(p => p.stock > 0 && p.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.7)' }} onClick={onClose}>
      <div
        className="w-full max-w-md rounded-3xl p-6 max-h-[90vh] overflow-y-auto"
        style={{ background: '#141414', border: '1px solid rgba(255,255,255,0.08)' }}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            {target && (
              <button onClick={() => setTargetId(null)} className="text-zinc-500 hover:text-white p-1 -ml-1">
                <ArrowLeft size={16} />
              </button>
            )}
            <Package size={16} className="text-purple-400" />
            <h2 className="text-sm font-bold text-white">Venda Rápida</h2>
          </div>
          <button onClick={onClose} className="text-zinc-500 hover:text-white p-1">
            <X size={18} />
          </button>
        </div>

        {!target ? (
          operations.length === 0 ? (
            <p className="text-xs text-center py-8" style={{ color: 'var(--text-faint)' }}>
              Nenhum atendimento em andamento agora — venda rápida precisa de um atendimento ativo pra vincular.
            </p>
          ) : (
            <div className="space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">Vender pra quem?</p>
              {operations.map(op => (
                <button
                  key={op.id}
                  onClick={() => setTargetId(op.id)}
                  className="w-full flex items-center gap-3 p-3 rounded-xl text-left transition-all hover:opacity-80"
                  style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}
                >
                  <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(168,85,247,0.15)' }}>
                    <User size={16} className="text-purple-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-white truncate">{op.customer.name}</p>
                    <p className="text-xs text-zinc-500 truncate">{op.service.name} · com {op.professional.name}</p>
                  </div>
                </button>
              ))}
            </div>
          )
        ) : (
          <>
            <div className="flex items-center gap-2 mb-4 text-xs" style={{ color: 'var(--text-faint)' }}>
              <User size={13} className="text-purple-400" />
              Vendendo para <span className="font-bold text-white">{target.customer.name}</span>
            </div>
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Buscar produto..."
              className="w-full bg-white/[0.02] border border-white/[0.06] rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-white/[0.15] mb-3"
            />
            {isLoading ? (
              <p className="text-xs text-center py-6 text-zinc-500">Carregando produtos...</p>
            ) : filtered.length === 0 ? (
              <p className="text-xs text-center py-6 text-zinc-500">Nenhum produto disponível.</p>
            ) : (
              <div className="grid grid-cols-3 gap-2 max-h-72 overflow-y-auto">
                {filtered.map(p => (
                  <button
                    key={p.id}
                    onClick={() => sellMutation.mutate(p.id)}
                    disabled={sellMutation.isPending}
                    className="rounded-xl p-2.5 flex flex-col items-center text-center disabled:opacity-40 transition-all hover:opacity-80"
                    style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}
                  >
                    <div className="w-12 h-12 rounded-lg overflow-hidden bg-zinc-900 flex items-center justify-center mb-1.5 border border-white/[0.06]">
                      {p.imageUrl ? <img src={p.imageUrl} alt="" className="w-full h-full object-cover" /> : <Package size={16} className="text-zinc-700" />}
                    </div>
                    <p className="text-[10px] font-bold text-white truncate w-full leading-tight">{p.name}</p>
                    <p className="text-[10px] font-black mt-0.5" style={{ color: 'var(--gold)' }}>R$ {p.price.toFixed(2)}</p>
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
