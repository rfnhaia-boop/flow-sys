import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { Users, Plus, Trash2, X, User, Pencil, Loader2, Camera, ChevronRight } from 'lucide-react';
import { GlassButton } from '../../components/ui/glass-button';
import { professionalsApi } from '../../api/services';
import type { ProfessionalItem } from '../../api/services';
import toast from 'react-hot-toast';

const emptyForm = { name: '', phone: '', photo: null as File | null, productCommissionPercent: '', serviceCommissionPercent: '' };

export function ProfissionaisPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProfessionalItem | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [preview, setPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: professionals, isLoading } = useQuery<ProfessionalItem[]>({
    queryKey: ['my-professionals'],
    queryFn: () => professionalsApi.getMine(),
  });

  const openCreate = () => {
    setForm(emptyForm);
    setPreview(null);
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (p: ProfessionalItem) => {
    setForm({
      name: p.name, phone: p.phone || '', photo: null,
      productCommissionPercent: p.productCommissionPercent ? String(p.productCommissionPercent) : '',
      serviceCommissionPercent: p.serviceCommissionPercent ? String(p.serviceCommissionPercent) : '',
    });
    setPreview(p.photoUrl || null);
    setEditing(p);
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: () => editing
      ? professionalsApi.update(editing.id, {
          name: form.name.trim(), phone: form.phone.trim() || undefined, photo: form.photo || undefined,
          productCommissionPercent: form.productCommissionPercent ? Number(form.productCommissionPercent) : 0,
          serviceCommissionPercent: form.serviceCommissionPercent ? Number(form.serviceCommissionPercent) : 0,
        })
      : professionalsApi.create({
          name: form.name.trim(), phone: form.phone.trim() || undefined, photo: form.photo || undefined,
          productCommissionPercent: form.productCommissionPercent ? Number(form.productCommissionPercent) : 0,
          serviceCommissionPercent: form.serviceCommissionPercent ? Number(form.serviceCommissionPercent) : 0,
        }),
    onSuccess: () => {
      toast.success(editing ? 'Profissional atualizado!' : 'Profissional cadastrado!');
      qc.invalidateQueries({ queryKey: ['my-professionals'] });
      setModalOpen(false);
    },
    onError: () => toast.error('Erro ao salvar profissional.'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => professionalsApi.delete(id),
    onSuccess: () => {
      toast.success('Profissional removido.');
      qc.invalidateQueries({ queryKey: ['my-professionals'] });
    },
    onError: () => toast.error('Erro ao remover.'),
  });

  return (
    <div className="min-h-screen pt-24 pb-16 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Users size={16} className="text-[#4D9EFF]" />
              <span className="text-[10px] font-black uppercase tracking-widest text-[#4D9EFF]">Equipe</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white">Profissionais</h1>
            <p className="text-sm text-zinc-500 mt-1">
              Cadastre quem atende na barbearia pra atribuir nos agendamentos e no PDV.
            </p>
          </div>
          <GlassButton onClick={openCreate} className="btn-magnetic flex-shrink-0" style={{ background: 'linear-gradient(135deg, #4D9EFF, rgba(77,158,255,0.8))', color: '#000', border: 'none' } as any} contentClassName="flex items-center gap-2 font-black uppercase tracking-wider text-xs px-5">
            <Plus size={14} /> Novo Profissional
          </GlassButton>
        </div>

        {/* List */}
        {isLoading ? (
          <div className="flex items-center justify-center py-24"><Loader2 className="animate-spin text-zinc-600" size={28} /></div>
        ) : !professionals?.length ? (
          <div className="glass-panel p-10 text-center">
            <Users size={32} className="text-zinc-700 mx-auto mb-3" />
            <h3 className="text-white font-bold mb-1">Nenhum profissional cadastrado</h3>
            <p className="text-sm text-zinc-500 mb-5">
              Sem cadastro, a Agenda continua funcionando normalmente pra loja toda — isso é opcional.
            </p>
            <GlassButton onClick={openCreate} className="btn-magnetic" style={{ background: 'linear-gradient(135deg, #4D9EFF, rgba(77,158,255,0.8))', color: '#000', border: 'none' } as any} contentClassName="flex items-center gap-2 font-black uppercase tracking-wider text-xs px-6">
              <Plus size={14} /> Cadastrar Primeiro Profissional
            </GlassButton>
          </div>
        ) : (
          <div className="space-y-3">
            {professionals.map(p => (
              <motion.div key={p.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                onClick={() => navigate(`/profissionais/${p.id}`)}
                className="glass-card p-4 flex items-center gap-4 cursor-pointer transition-colors hover:bg-white/[0.03]">
                <div className="w-14 h-14 rounded-full overflow-hidden flex-shrink-0 border border-white/[0.06] bg-zinc-900 flex items-center justify-center">
                  {p.photoUrl ? (
                    <img src={p.photoUrl} alt={p.name} className="w-full h-full object-cover" />
                  ) : (
                    <User size={20} className="text-zinc-700" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-bold text-white text-sm truncate">{p.name}</h4>
                  {p.phone && <p className="text-xs text-zinc-500 mt-0.5">{p.phone}</p>}
                </div>
                <button
                  onClick={(e) => { e.stopPropagation(); openEdit(p); }}
                  className="w-9 h-9 rounded-lg flex items-center justify-center bg-white/[0.03] border border-white/[0.06] text-zinc-500 hover:text-white transition-colors flex-shrink-0">
                  <Pencil size={14} />
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); if (confirm(`Remover ${p.name}?`)) deleteMutation.mutate(p.id); }}
                  disabled={deleteMutation.isPending}
                  className="w-9 h-9 rounded-lg flex items-center justify-center bg-white/[0.03] border border-white/[0.06] text-zinc-500 hover:text-red-400 hover:border-red-500/30 transition-colors flex-shrink-0">
                  <Trash2 size={14} />
                </button>
                <ChevronRight size={16} className="text-zinc-700 flex-shrink-0" />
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
              className="w-full max-w-sm glass-modal rounded-[24px] flex flex-col overflow-hidden"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-center justify-between p-5 border-b border-white/[0.04]">
                <h2 className="text-base font-bold text-white">{editing ? 'Editar Profissional' : 'Novo Profissional'}</h2>
                <button onClick={() => setModalOpen(false)} className="w-8 h-8 flex items-center justify-center rounded-full bg-white/[0.04] text-zinc-400 hover:text-white border border-white/[0.06]">
                  <X size={14} />
                </button>
              </div>

              <div className="p-5 space-y-4">
                {/* Foto */}
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="relative w-20 h-20 rounded-full overflow-hidden bg-zinc-900 border-2 border-dashed border-white/[0.12] flex items-center justify-center hover:border-[#4D9EFF]/50 transition-colors"
                  >
                    {preview ? (
                      <img src={preview} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <Camera size={20} className="text-zinc-600" />
                    )}
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={e => {
                      const f = e.target.files?.[0];
                      if (f) { setForm(d => ({ ...d, photo: f })); setPreview(URL.createObjectURL(f)); }
                    }}
                  />
                </div>

                <div>
                  <label className="text-[10px] text-zinc-500 uppercase tracking-widest font-black mb-2 block">Nome</label>
                  <input
                    value={form.name}
                    onChange={e => setForm(d => ({ ...d, name: e.target.value }))}
                    placeholder="Ex: João Silva"
                    className="w-full bg-white/[0.02] border border-white/[0.06] rounded-xl px-4 py-3 text-sm text-white placeholder:text-zinc-700 focus:outline-none focus:border-white/[0.12] transition-colors"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-zinc-500 uppercase tracking-widest font-black mb-2 block">WhatsApp (opcional)</label>
                  <input
                    value={form.phone}
                    onChange={e => setForm(d => ({ ...d, phone: e.target.value }))}
                    placeholder="Ex: 11999999999"
                    className="w-full bg-white/[0.02] border border-white/[0.06] rounded-xl px-4 py-3 text-sm text-white placeholder:text-zinc-700 focus:outline-none focus:border-white/[0.12] transition-colors"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-zinc-500 uppercase tracking-widest font-black mb-2 block">Comissão em produtos (%)</label>
                  <input
                    value={form.productCommissionPercent}
                    onChange={e => setForm(d => ({ ...d, productCommissionPercent: e.target.value.replace(/[^0-9.]/g, '') }))}
                    placeholder="Ex: 10"
                    inputMode="decimal"
                    className="w-full bg-white/[0.02] border border-white/[0.06] rounded-xl px-4 py-3 text-sm text-white placeholder:text-zinc-700 focus:outline-none focus:border-white/[0.12] transition-colors"
                  />
                  <p className="text-[11px] text-zinc-600 mt-1.5">Quanto ele ganha sobre produtos vendidos por ele no PDV.</p>
                </div>
                <div>
                  <label className="text-[10px] text-zinc-500 uppercase tracking-widest font-black mb-2 block">Comissão em serviços (%)</label>
                  <input
                    value={form.serviceCommissionPercent}
                    onChange={e => setForm(d => ({ ...d, serviceCommissionPercent: e.target.value.replace(/[^0-9.]/g, '') }))}
                    placeholder="Ex: 70"
                    inputMode="decimal"
                    className="w-full bg-white/[0.02] border border-white/[0.06] rounded-xl px-4 py-3 text-sm text-white placeholder:text-zinc-700 focus:outline-none focus:border-white/[0.12] transition-colors"
                  />
                  <p className="text-[11px] text-zinc-600 mt-1.5">Quanto ele fica com o valor do corte/serviço prestado. O resto fica com a barbearia.</p>
                </div>
              </div>

              <div className="p-5 border-t border-white/[0.04]">
                <GlassButton
                  disabled={!form.name.trim() || saveMutation.isPending}
                  onClick={() => saveMutation.mutate()}
                  className="w-full btn-magnetic"
                  style={{ background: form.name.trim() ? 'linear-gradient(135deg, #4D9EFF, rgba(77,158,255,0.8))' : 'rgba(255,255,255,0.03)', color: form.name.trim() ? '#000' : '#555', border: 'none' } as any}
                  contentClassName="flex items-center justify-center font-black uppercase tracking-widest w-full text-xs gap-2"
                >
                  {saveMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : editing ? 'Salvar Alterações' : 'Cadastrar Profissional'}
                </GlassButton>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
