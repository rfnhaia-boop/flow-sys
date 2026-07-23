import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { Tag, Plus, Trash2, X, Scissors, Package, Loader2 } from 'lucide-react';
import { GlassButton } from '../../components/ui/glass-button';
import { api } from '../../api/client';
import { upsellsApi } from '../../api/services';
import type { UpsellItem } from '../../api/services';
import toast from 'react-hot-toast';

interface CatalogItem {
  id: string;
  name: string;
  price: number;
  imageUrl?: string;
  type: 'Product' | 'Service';
}

export function UpsellsPage() {
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [tab, setTab] = useState<'Product' | 'Service'>('Product');
  const [selectedItem, setSelectedItem] = useState<CatalogItem | null>(null);
  const [discountPercent, setDiscountPercent] = useState(20);

  const { data: myUpsells, isLoading } = useQuery({
    queryKey: ['my-upsells'],
    queryFn: () => upsellsApi.getMine(),
  });

  const { data: myProfile } = useQuery({
    queryKey: ['my-barber-profile'],
    queryFn: () => api.get('/barbers/me').then(r => r.data),
  });

  const { data: storeProducts } = useQuery({
    queryKey: ['store-products', myProfile?.id],
    queryFn: () => api.get('/store/products', { params: { barberProfileId: myProfile.id } }).then(r => r.data),
    enabled: !!myProfile?.id,
  });

  const services: CatalogItem[] = (myProfile?.services || []).map((s: any) => ({
    id: s.id, name: s.name, price: s.price, imageUrl: s.imageUrl, type: 'Service' as const,
  }));
  const products: CatalogItem[] = (storeProducts || []).map((p: any) => ({
    id: p.id, name: p.name, price: p.price, imageUrl: p.imageUrl, type: 'Product' as const,
  }));

  const usedIds = new Set((myUpsells || []).map((u: UpsellItem) => u.productId || u.serviceId));
  const availableCatalog = (tab === 'Product' ? products : services).filter(i => !usedIds.has(i.id));

  const createMutation = useMutation({
    mutationFn: () => upsellsApi.create({
      itemType: selectedItem!.type,
      itemId: selectedItem!.id,
      discountPercent,
    }),
    onSuccess: () => {
      toast.success('Oferta adicionada!');
      qc.invalidateQueries({ queryKey: ['my-upsells'] });
      setModalOpen(false);
      setSelectedItem(null);
      setDiscountPercent(20);
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message || err?.response?.data || 'Erro ao criar oferta.';
      toast.error(typeof msg === 'string' ? msg : 'Erro ao criar oferta.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => upsellsApi.delete(id),
    onSuccess: () => {
      toast.success('Oferta removida.');
      qc.invalidateQueries({ queryKey: ['my-upsells'] });
    },
  });

  return (
    <div className="min-h-screen pt-24 pb-16 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Tag size={16} className="text-[#4D9EFF]" />
              <span className="text-[10px] font-black uppercase tracking-widest text-[#4D9EFF]">Vendas Extras</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white">Ofertas no Agendamento</h1>
            <p className="text-sm text-zinc-500 mt-1">
              Produtos e serviços com desconto que aparecem quando o cliente confirma o agendamento.
            </p>
          </div>
          <GlassButton onClick={() => setModalOpen(true)} className="btn-magnetic flex-shrink-0" style={{ background: 'linear-gradient(135deg, #4D9EFF, rgba(77,158,255,0.8))', color: '#000', border: 'none' } as any} contentClassName="flex items-center gap-2 font-black uppercase tracking-wider text-xs px-5">
            <Plus size={14} /> Nova Oferta
          </GlassButton>
        </div>

        {/* List */}
        {isLoading ? (
          <div className="flex items-center justify-center py-24"><Loader2 className="animate-spin text-zinc-600" size={28} /></div>
        ) : !myUpsells?.length ? (
          <div className="glass-panel p-10 text-center">
            <Tag size={32} className="text-zinc-700 mx-auto mb-3" />
            <h3 className="text-white font-bold mb-1">Nenhuma oferta ativa</h3>
            <p className="text-sm text-zinc-500 mb-5">Crie ofertas com desconto para vender mais no momento do agendamento.</p>
            <GlassButton onClick={() => setModalOpen(true)} className="btn-magnetic" style={{ background: 'linear-gradient(135deg, #4D9EFF, rgba(77,158,255,0.8))', color: '#000', border: 'none' } as any} contentClassName="flex items-center gap-2 font-black uppercase tracking-wider text-xs px-6">
              <Plus size={14} /> Criar Primeira Oferta
            </GlassButton>
          </div>
        ) : (
          <div className="space-y-3">
            {myUpsells.map((u: UpsellItem) => (
              <motion.div key={u.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="glass-card p-4 flex items-center gap-4">
                <div className="w-14 h-14 rounded-xl overflow-hidden flex-shrink-0 border border-white/[0.06] bg-zinc-900 flex items-center justify-center">
                  {u.imageUrl ? (
                    <img src={u.imageUrl} alt={u.name} className="w-full h-full object-cover" />
                  ) : u.itemType === 'Service' ? (
                    <Scissors size={18} className="text-zinc-700" />
                  ) : (
                    <Package size={18} className="text-zinc-700" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h4 className="font-bold text-white text-sm truncate">{u.name}</h4>
                    <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 flex-shrink-0">
                      -{u.discountPercent.toFixed(0)}%
                    </span>
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-white/[0.04] text-zinc-500 flex-shrink-0">
                      {u.itemType === 'Service' ? 'Serviço' : 'Produto'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-xs text-zinc-600 line-through">R$ {u.originalPrice.toFixed(2)}</span>
                    <span className="text-sm font-black text-[#4D9EFF]">R$ {u.finalPrice.toFixed(2)}</span>
                  </div>
                </div>
                <button
                  onClick={() => deleteMutation.mutate(u.id)}
                  disabled={deleteMutation.isPending}
                  className="w-9 h-9 rounded-lg flex items-center justify-center bg-white/[0.03] border border-white/[0.06] text-zinc-500 hover:text-red-400 hover:border-red-500/30 transition-colors flex-shrink-0"
                >
                  <Trash2 size={14} />
                </button>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* MODAL */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 glass-modal-backdrop z-[100] flex items-center justify-center p-4" onClick={() => setModalOpen(false)}>
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md glass-modal rounded-[24px] max-h-[85vh] flex flex-col overflow-hidden"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-center justify-between p-5 border-b border-white/[0.04]">
                <h2 className="text-base font-bold text-white">Nova Oferta</h2>
                <button onClick={() => setModalOpen(false)} className="w-8 h-8 flex items-center justify-center rounded-full bg-white/[0.04] text-zinc-400 hover:text-white border border-white/[0.06]">
                  <X size={14} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5">
                {/* Tabs */}
                <div className="flex gap-2 mb-4 p-1 bg-white/[0.02] rounded-xl border border-white/[0.06]">
                  {(['Product', 'Service'] as const).map(t => (
                    <button
                      key={t}
                      onClick={() => { setTab(t); setSelectedItem(null); }}
                      className={`flex-1 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition-colors ${tab === t ? 'bg-[#4D9EFF] text-black' : 'text-zinc-500'}`}
                    >
                      {t === 'Product' ? 'Produtos' : 'Serviços'}
                    </button>
                  ))}
                </div>

                {/* Catalog picker */}
                <div className="space-y-2 mb-5 max-h-52 overflow-y-auto">
                  {availableCatalog.length === 0 ? (
                    <p className="text-center text-xs text-zinc-600 py-6">
                      {tab === 'Product' ? 'Nenhum produto disponível.' : 'Nenhum serviço disponível.'}
                    </p>
                  ) : availableCatalog.map(item => {
                    const active = selectedItem?.id === item.id;
                    return (
                      <div
                        key={item.id}
                        onClick={() => setSelectedItem(item)}
                        className={`glass-service-card flex items-center gap-3 p-3 !rounded-xl`}
                        style={{ '--accent-rgb': '77,158,255', borderColor: active ? '#4D9EFF' : undefined, background: active ? 'rgba(77,158,255,0.06)' : undefined } as any}
                      >
                        <div className="w-11 h-11 rounded-lg overflow-hidden flex-shrink-0 bg-zinc-900 flex items-center justify-center border border-white/[0.06]">
                          {item.imageUrl ? <img src={item.imageUrl} className="w-full h-full object-cover" /> : (tab === 'Product' ? <Package size={16} className="text-zinc-700" /> : <Scissors size={16} className="text-zinc-700" />)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold text-white truncate">{item.name}</p>
                          <p className="text-xs text-zinc-500">R$ {item.price.toFixed(2)}</p>
                        </div>
                        <div className="w-5 h-5 rounded-full border-2 flex-shrink-0" style={{ borderColor: active ? '#4D9EFF' : 'rgba(255,255,255,0.12)', background: active ? '#4D9EFF' : 'transparent' }} />
                      </div>
                    );
                  })}
                </div>

                {/* Discount */}
                {selectedItem && (
                  <div className="mb-4">
                    <label className="text-[10px] text-zinc-500 uppercase tracking-widest font-black mb-2 block">
                      Desconto — {discountPercent}%
                    </label>
                    <input
                      type="range"
                      min={5}
                      max={70}
                      step={5}
                      value={discountPercent}
                      onChange={e => setDiscountPercent(Number(e.target.value))}
                      className="w-full accent-[#4D9EFF]"
                    />
                    <div className="flex justify-between items-center mt-3 px-3 py-2 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                      <span className="text-xs text-zinc-500 line-through">R$ {selectedItem.price.toFixed(2)}</span>
                      <span className="text-sm font-black text-[#4D9EFF]">
                        R$ {(selectedItem.price * (1 - discountPercent / 100)).toFixed(2)}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-5 border-t border-white/[0.04]">
                <GlassButton
                  disabled={!selectedItem || createMutation.isPending}
                  onClick={() => createMutation.mutate()}
                  className="w-full btn-magnetic"
                  style={{ background: selectedItem ? 'linear-gradient(135deg, #4D9EFF, rgba(77,158,255,0.8))' : 'rgba(255,255,255,0.03)', color: selectedItem ? '#000' : '#555', border: 'none' } as any}
                  contentClassName="flex items-center justify-center font-black uppercase tracking-widest w-full text-xs gap-2"
                >
                  {createMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : 'Adicionar Oferta'}
                </GlassButton>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
