import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { Package, Plus, Pencil, Trash2, X, Save } from 'lucide-react';
import toast from 'react-hot-toast';

const CATEGORIES = ['Cuidados', 'Ferramentas', 'Acessorios', 'Outros'];
const CATEGORY_LABELS: Record<string, string> = {
  Cuidados: 'Cuidados', Ferramentas: 'Ferramentas', Acessorios: 'Acessórios', Outros: 'Outros'
};

interface Product {
  id: string; name: string; description?: string; price: number;
  category: string; imageUrl?: string; stock: number; isFeatured: boolean; isActive: boolean;
}

const emptyForm = { name: '', description: '', price: '', category: 'Outros', stock: '0', isFeatured: false, image: null as File | null };

export function AdminProdutosPage() {
  const qc = useQueryClient();
  const [modal, setModal] = useState<{ open: boolean; editing: Product | null }>({ open: false, editing: null });
  const [form, setForm] = useState(emptyForm);
  const [preview, setPreview] = useState<string | null>(null);

  const { data: products = [], isLoading } = useQuery<Product[]>({
    queryKey: ['admin-products'],
    queryFn: () => api.get('/store/products').then(r => r.data),
  });

  const { data: commissions } = useQuery({
    queryKey: ['my-commissions'],
    queryFn: () => api.get('/store/commissions').then(r => r.data),
  });

  const openCreate = () => { setForm(emptyForm); setPreview(null); setModal({ open: true, editing: null }); };
  const openEdit = (p: Product) => {
    setForm({ name: p.name, description: p.description ?? '', price: String(p.price), category: p.category, stock: String(p.stock), isFeatured: p.isFeatured, image: null });
    setPreview(p.imageUrl ?? null);
    setModal({ open: true, editing: p });
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const fd = new FormData();
      fd.append('name', form.name);
      fd.append('description', form.description);
      fd.append('price', form.price);
      fd.append('category', form.category);
      fd.append('stock', form.stock);
      fd.append('isFeatured', String(form.isFeatured));
      if (form.image) fd.append('image', form.image);
      if (modal.editing) {
        await api.put(`/admin/products/${modal.editing.id}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      } else {
        await api.post('/admin/products', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      }
    },
    onSuccess: () => {
      toast.success(modal.editing ? 'Produto atualizado!' : 'Produto criado!');
      setModal({ open: false, editing: null });
      qc.invalidateQueries({ queryKey: ['admin-products'] });
      qc.invalidateQueries({ queryKey: ['store-products'] });
    },
    onError: () => toast.error('Erro ao salvar produto.'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/products/${id}`),
    onSuccess: () => { toast.success('Produto removido.'); qc.invalidateQueries({ queryKey: ['admin-products'] }); },
  });

  return (
    <div className="min-h-screen">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
          <div>
            <h1 className="text-3xl font-extrabold text-gray-900 dark:text-white">Produtos da Loja</h1>
            <p className="text-gray-500 dark:text-gray-400 text-sm">Gerencie os produtos e veja suas comissões</p>
          </div>
          <Button onClick={openCreate}><Plus size={16} /> Novo produto</Button>
        </div>

        {/* Comissões resumo */}
        {commissions && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            {[
              { label: 'A receber', value: `R$ ${Number(commissions.pendingAmount ?? 0).toFixed(2)}`, color: 'text-amber-600' },
              { label: 'Já recebido', value: `R$ ${Number(commissions.paidAmount ?? 0).toFixed(2)}`, color: 'text-green-600' },
              { label: 'Comissão', value: `${commissions.commissionPercent ?? 10}%`, color: 'text-blue-600' },
            ].map(s => (
              <div key={s.label} className="bg-white dark:bg-gray-800 rounded-2xl p-5 border border-gray-100 dark:border-gray-700 shadow-sm">
                <p className={`text-2xl font-extrabold ${s.color}`}>{s.value}</p>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{s.label}</p>
              </div>
            ))}
          </div>
        )}

        {/* Lista de produtos */}
        {isLoading ? (
          <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-20 bg-white dark:bg-gray-800 rounded-2xl animate-pulse" />)}</div>
        ) : products.length === 0 ? (
          <div className="text-center py-20 text-gray-400">
            <Package className="w-12 h-12 mx-auto mb-4 opacity-30" />
            <p>Nenhum produto cadastrado ainda.</p>
            <button onClick={openCreate} className="mt-3 text-amber-600 dark:text-amber-400 text-sm hover:underline">Criar primeiro produto</button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {products.map(p => (
              <div key={p.id} className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden">
                {p.imageUrl ? (
                  <img src={p.imageUrl} alt={p.name} className="w-full h-36 object-cover" />
                ) : (
                  <div className="w-full h-36 bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
                    <Package size={32} className="text-gray-300 dark:text-gray-500" />
                  </div>
                )}
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <p className="font-semibold text-gray-900 dark:text-white text-sm truncate flex-1">{p.name}</p>
                    {p.isFeatured && <span className="text-xs bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 px-2 py-0.5 rounded-full flex-shrink-0">Destaque</span>}
                  </div>
                  <p className="text-xs text-gray-400 mb-2">{CATEGORY_LABELS[p.category] ?? p.category} · {p.stock} em estoque</p>
                  <p className="text-lg font-extrabold text-amber-600 dark:text-amber-400 mb-3">R$ {p.price.toFixed(2)}</p>
                  <div className="flex gap-2">
                    <button onClick={() => openEdit(p)} className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 text-xs font-medium hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors">
                      <Pencil size={12} /> Editar
                    </button>
                    <button onClick={() => { if (confirm('Remover produto?')) deleteMutation.mutate(p.id); }}
                      className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-red-50 dark:bg-red-900/20 text-red-500 text-xs hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors">
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal criar/editar */}
      {modal.open && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-3xl p-6 max-w-md w-full shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                {modal.editing ? 'Editar produto' : 'Novo produto'}
              </h2>
              <button onClick={() => setModal({ open: false, editing: null })} className="text-gray-400 hover:text-gray-600">
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4">
              {/* Preview da imagem */}
              <div>
                <label className="block text-xs text-gray-500 mb-1">Foto do produto</label>
                <div className="relative">
                  {preview ? (
                    <img src={preview} alt="" className="w-full h-40 object-cover rounded-xl" />
                  ) : (
                    <div className="w-full h-40 bg-gray-100 dark:bg-gray-700 rounded-xl flex items-center justify-center border-2 border-dashed border-gray-300 dark:border-gray-600">
                      <Package size={32} className="text-gray-300" />
                    </div>
                  )}
                  <label className="absolute bottom-2 right-2 bg-amber-500 text-white text-xs px-3 py-1.5 rounded-lg cursor-pointer hover:bg-amber-600 transition-colors">
                    Escolher foto
                    <input type="file" accept="image/*" className="hidden" onChange={e => {
                      const f = e.target.files?.[0];
                      if (f) { setForm(d => ({ ...d, image: f })); setPreview(URL.createObjectURL(f)); }
                    }} />
                  </label>
                </div>
              </div>

              <Field label="Nome do produto *" value={form.name} onChange={v => setForm(d => ({ ...d, name: v }))} placeholder="Ex: Pomada Modeladora" />
              <div>
                <label className="block text-xs text-gray-500 mb-1">Descrição</label>
                <textarea value={form.description} onChange={e => setForm(d => ({ ...d, description: e.target.value }))}
                  rows={2} placeholder="Descreva o produto..."
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Preço (R$) *" value={form.price} onChange={v => setForm(d => ({ ...d, price: v }))} placeholder="0.00" type="number" />
                <Field label="Estoque *" value={form.stock} onChange={v => setForm(d => ({ ...d, stock: v }))} placeholder="0" type="number" />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Categoria</label>
                <select value={form.category} onChange={e => setForm(d => ({ ...d, category: e.target.value }))}
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm">
                  {CATEGORIES.map(c => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}
                </select>
              </div>
              <label className="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" checked={form.isFeatured} onChange={e => setForm(d => ({ ...d, isFeatured: e.target.checked }))}
                  className="w-4 h-4 accent-amber-500" />
                <span className="text-sm text-gray-700 dark:text-gray-300">Produto em destaque</span>
              </label>
            </div>

            <div className="flex gap-3 mt-6">
              <Button variant="secondary" onClick={() => setModal({ open: false, editing: null })}>Cancelar</Button>
              <Button onClick={() => saveMutation.mutate()} loading={saveMutation.isPending}
                disabled={!form.name || !form.price} className="flex-1">
                <Save size={14} /> Salvar produto
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Field({ label, value, onChange, placeholder, type = 'text' }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string;
}) {
  return (
    <div>
      <label className="block text-xs text-gray-500 mb-1">{label}</label>
      <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
        className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm" />
    </div>
  );
}
