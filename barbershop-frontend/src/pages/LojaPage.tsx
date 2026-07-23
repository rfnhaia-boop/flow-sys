import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { api } from '../api/client';
import { useCart } from '../contexts/CartContext';
import { useAuth } from '../contexts/AuthContext';
import { ShoppingCart, Search, Package, Star, Plus, Minus, X, ShoppingBag, Pencil, Trash2, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';

const CATEGORIES = ['Todos', 'Cuidados', 'Ferramentas', 'Acessorios', 'Outros'];
const CATEGORY_LABELS: Record<string, string> = {
  Todos: 'Todos', Cuidados: 'Cuidados', Ferramentas: 'Ferramentas',
  Acessorios: 'Acessórios', Outros: 'Outros',
};

interface Product {
  id: string; name: string; description?: string; price: number;
  category: string; imageUrl?: string; stock: number; isFeatured: boolean;
}

export function LojaPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.userType === 'Admin';
  const qc = useQueryClient();
  const { add, items, remove, update, total, count, clear } = useCart();
  const [category, setCategory] = useState('Todos');
  const [q, setQ] = useState('');
  const [cartOpen, setCartOpen] = useState(false);
  const [selected, setSelected] = useState<Product | null>(null);
  const referralBarberId = searchParams.get('ref');

  const { data: storeInfo } = useQuery({
    queryKey: ['store-info'],
    queryFn: () => api.get('/store/info').then(r => r.data),
  });

  const { data: products = [], isLoading } = useQuery<Product[]>({
    queryKey: ['store-products', category, q],
    queryFn: () => api.get('/store/products', {
      params: {
        category: category === 'Todos' ? undefined : category,
        q: q || undefined,
      }
    }).then(r => r.data),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/products/${id}`),
    onSuccess: () => { toast.success('Produto removido.'); qc.invalidateQueries({ queryKey: ['store-products'] }); },
    onError: () => toast.error('Erro ao remover produto.'),
  });

  const handleAdd = (p: Product) => {
    if (p.stock === 0) { toast.error('Produto sem estoque.'); return; }
    add({ id: p.id, name: p.name, price: p.price, imageUrl: p.imageUrl ?? undefined, stock: p.stock });
    toast.success(`${p.name} adicionado ao carrinho!`);
  };

  const cartItem = (id: string) => items.find(i => i.id === id);

  return (
    <div className="min-h-screen">
      {/* Banner de admin */}
      {isAdmin && (
        <div className="py-2.5 px-4 flex items-center justify-between gap-3" style={{ background: 'var(--bg2)', borderBottom: '1px solid var(--line)' }}>
          <div className="flex items-center gap-2 text-sm font-medium" style={{ color: 'var(--gold)' }}>
            <ShieldCheck size={14} /> Modo administrador — você pode editar produtos diretamente
          </div>
          <Link to="/admin" className="text-xs px-3 py-1 rounded-lg transition-colors" style={{ color: 'var(--gold)', border: '1px solid var(--gold-line)' }}>
            Ir ao Painel Admin →
          </Link>
        </div>
      )}

      {/* Banner promocional */}
      {storeInfo?.promoActive && storeInfo?.promoBannerText && (
        <div className="py-2.5 px-4 text-center" style={{ background: 'var(--gold)', color: 'var(--bg)' }}>
          <p className="text-sm font-medium">
            {storeInfo.promoBannerText}
            {storeInfo.promoLinkUrl && (
              <a href={storeInfo.promoLinkUrl} className="ml-2 underline font-bold hover:text-amber-100 transition-colors">
                Ver mais →
              </a>
            )}
          </p>
        </div>
      )}

      {/* Hero */}
      <div className="py-12 px-4 text-center relative overflow-hidden" style={{ background: 'rgba(12,11,9,0.65)', borderBottom: '1px solid var(--line)' }}>
        {storeInfo?.bannerUrl && (
          <img src={storeInfo.bannerUrl} alt="" className="absolute inset-0 w-full h-full object-cover" style={{ opacity: 0.08, filter: 'saturate(0)' }} />
        )}
        <div className="relative z-10 max-w-2xl mx-auto">
          <div className="ornament justify-center mb-5" style={{ maxWidth: 160, margin: '0 auto 20px' }}>
            <div className="line" /><ShoppingBag size={13} style={{ color: 'var(--gold)', flexShrink: 0 }} /><div className="line" />
          </div>
          <h1 className="serif font-semibold mb-3" style={{ fontSize: 'clamp(2rem,4vw,2.8rem)', color: 'var(--text)', fontFamily: 'var(--font-display)' }}>
            {storeInfo?.storeName ?? 'Produtos para Barbearia'}
          </h1>
          <p className="mb-6 text-sm" style={{ color: 'var(--text-faint)' }}>{storeInfo?.description ?? 'Tudo que você precisa, com entrega rápida'}</p>
          <div className="relative max-w-md mx-auto flex items-center gap-3 px-4 py-3 rounded-xl" style={{ background: 'var(--bg2)', border: '1px solid var(--gold-line)' }}>
            <Search className="w-4 h-4 flex-shrink-0" style={{ color: 'var(--gold)' }} />
            <input value={q} onChange={e => setQ(e.target.value)}
              placeholder="Buscar produto..."
              className="flex-1 bg-transparent outline-none text-sm"
              style={{ color: 'var(--text)' }} />
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {/* Filtros + botão carrinho */}
        <div className="flex items-center justify-between gap-4 mb-6 flex-wrap">
          <div className="flex gap-2 flex-wrap">
            {CATEGORIES.map(cat => (
              <button key={cat} onClick={() => setCategory(cat)}
                className={`px-4 py-1.5 rounded-full text-sm font-medium border-2 transition-all ${
                  category === cat
                    ? 'border-amber-500 bg-amber-500 text-white'
                    : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-amber-300'
                }`}>
                {CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>
          <button onClick={() => setCartOpen(true)}
            className="relative flex items-center gap-2 bg-amber-500 hover:bg-amber-600 text-white px-5 py-2.5 rounded-xl font-medium text-sm shadow-md transition-colors">
            <ShoppingCart size={16} />
            Carrinho
            {count > 0 && (
              <span className="absolute -top-2 -right-2 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center font-bold">
                {count}
              </span>
            )}
          </button>
        </div>

        {/* Grid de produtos */}
        {isLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="bg-white dark:bg-gray-800 rounded-2xl h-64 animate-pulse" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="text-center py-20 text-gray-400">
            <Package className="w-12 h-12 mx-auto mb-4 opacity-30" />
            <p className="font-medium">Nenhum produto encontrado</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {products.map(p => {
              const inCart = cartItem(p.id);
              return (
                <div key={p.id} className="bg-white dark:bg-gray-800 rounded-2xl overflow-hidden border border-gray-100 dark:border-gray-700 shadow-sm hover:shadow-md transition-all group">
                  <div className="relative aspect-square bg-gray-100 dark:bg-gray-900 cursor-pointer" onClick={() => setSelected(p)}>
                    {p.imageUrl ? (
                      <img src={p.imageUrl} alt={p.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Package className="w-12 h-12 text-gray-300 dark:text-gray-600" />
                      </div>
                    )}
                    {p.isFeatured && (
                      <span className="absolute top-2 left-2 bg-amber-500 text-white text-xs px-2 py-0.5 rounded-full font-medium flex items-center gap-1">
                        <Star size={10} className="fill-white" /> Destaque
                      </span>
                    )}
                    {p.stock === 0 && (
                      <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                        <span className="bg-red-500 text-white text-xs font-bold px-3 py-1 rounded-full">Esgotado</span>
                      </div>
                    )}
                    {isAdmin && (
                      <div className="absolute top-2 left-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Link to="/admin" title="Editar produto no painel"
                          className="w-7 h-7 bg-white rounded-lg flex items-center justify-center shadow hover:bg-amber-50 transition-colors">
                          <Pencil size={12} className="text-amber-600" />
                        </Link>
                        <button onClick={e => { e.stopPropagation(); if (confirm(`Remover "${p.name}"?`)) deleteMutation.mutate(p.id); }}
                          title="Remover produto"
                          className="w-7 h-7 bg-white rounded-lg flex items-center justify-center shadow hover:bg-red-50 transition-colors">
                          <Trash2 size={12} className="text-red-500" />
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="p-3">
                    <p className="font-semibold text-gray-900 dark:text-white text-sm truncate mb-0.5">{p.name}</p>
                    <p className="text-xs text-gray-400 mb-2">{CATEGORY_LABELS[p.category] ?? p.category}</p>
                    <p className="text-lg font-extrabold text-amber-600 dark:text-amber-400 mb-3">
                      R$ {p.price.toFixed(2)}
                    </p>
                    {inCart ? (
                      <div className="flex items-center gap-2">
                        <button onClick={() => update(p.id, inCart.quantity - 1)}
                          className="w-7 h-7 rounded-lg bg-gray-100 dark:bg-gray-700 flex items-center justify-center text-gray-700 dark:text-gray-300 hover:bg-amber-100 transition-colors">
                          <Minus size={12} />
                        </button>
                        <span className="flex-1 text-center text-sm font-bold text-gray-900 dark:text-white">{inCart.quantity}</span>
                        <button onClick={() => update(p.id, inCart.quantity + 1)}
                          disabled={inCart.quantity >= p.stock}
                          className="w-7 h-7 rounded-lg bg-amber-500 hover:bg-amber-600 flex items-center justify-center text-white transition-colors disabled:opacity-50">
                          <Plus size={12} />
                        </button>
                      </div>
                    ) : (
                      <button onClick={() => handleAdd(p)} disabled={p.stock === 0}
                        className="w-full bg-amber-500 hover:bg-amber-600 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-medium py-2 rounded-xl transition-colors">
                        Adicionar
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Botão flutuante admin */}
      {isAdmin && (
        <Link to="/admin"
          className="fixed bottom-6 right-6 z-40 flex items-center gap-2 bg-amber-500 hover:bg-amber-600 text-white font-bold px-5 py-3 rounded-2xl shadow-2xl transition-colors">
          <Plus size={18} /> Adicionar produto
        </Link>
      )}

      {/* Drawer Carrinho */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div className="flex-1 bg-black/40" onClick={() => setCartOpen(false)} />
          <div className="w-full max-w-sm bg-white dark:bg-gray-900 flex flex-col shadow-2xl">
            <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-gray-800">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">Carrinho</h2>
              <button onClick={() => setCartOpen(false)} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
                <X size={20} className="text-gray-600 dark:text-gray-400" />
              </button>
            </div>

            {items.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-gray-400 gap-3">
                <ShoppingCart className="w-12 h-12 opacity-30" />
                <p className="text-sm">Carrinho vazio</p>
              </div>
            ) : (
              <>
                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  {items.map(item => (
                    <div key={item.id} className="flex items-center gap-3 bg-gray-50 dark:bg-gray-800 rounded-xl p-3">
                      {item.imageUrl ? (
                        <img src={item.imageUrl} alt={item.name} className="w-12 h-12 rounded-lg object-cover flex-shrink-0" />
                      ) : (
                        <div className="w-12 h-12 rounded-lg bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center flex-shrink-0">
                          <Package size={20} className="text-amber-600" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{item.name}</p>
                        <p className="text-xs text-amber-600 dark:text-amber-400 font-semibold">R$ {item.price.toFixed(2)}</p>
                      </div>
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <button onClick={() => update(item.id, item.quantity - 1)}
                          className="w-6 h-6 rounded-md bg-gray-200 dark:bg-gray-700 flex items-center justify-center">
                          <Minus size={10} />
                        </button>
                        <span className="w-5 text-center text-sm font-bold">{item.quantity}</span>
                        <button onClick={() => update(item.id, item.quantity + 1)}
                          disabled={item.stock !== undefined && item.quantity >= item.stock}
                          className="w-6 h-6 rounded-md bg-amber-500 text-white flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed">
                          <Plus size={10} />
                        </button>
                        <button onClick={() => remove(item.id)} className="ml-1 text-gray-400 hover:text-red-500 transition-colors">
                          <X size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="p-5 border-t border-gray-100 dark:border-gray-800 space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600 dark:text-gray-400">Total</span>
                    <span className="text-2xl font-extrabold text-amber-600 dark:text-amber-400">R$ {total.toFixed(2)}</span>
                  </div>
                  <button
                    onClick={() => {
                      setCartOpen(false);
                      navigate('/loja/checkout', { state: { items, total, referralBarberId } });
                    }}
                    className="w-full bg-amber-500 hover:bg-amber-600 text-white font-bold py-3 rounded-xl transition-colors shadow-md"
                  >
                    Finalizar compra
                  </button>
                  <button onClick={clear} className="w-full text-sm text-gray-400 hover:text-red-500 transition-colors">
                    Limpar carrinho
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Modal produto */}
      {selected && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-3xl max-w-md w-full shadow-2xl overflow-hidden">
            {selected.imageUrl ? (
              <img src={selected.imageUrl} alt={selected.name} className="w-full h-56 object-cover" />
            ) : (
              <div className="w-full h-56 bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
                <Package className="w-16 h-16 text-gray-300" />
              </div>
            )}
            <div className="p-5">
              <div className="flex items-start justify-between gap-3 mb-2">
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">{selected.name}</h2>
                <button onClick={() => setSelected(null)} className="text-gray-400 hover:text-gray-600 flex-shrink-0">
                  <X size={20} />
                </button>
              </div>
              <p className="text-sm text-gray-400 mb-1">{CATEGORY_LABELS[selected.category]}</p>
              {selected.description && <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">{selected.description}</p>}
              <div className="flex items-center justify-between">
                <span className="text-2xl font-extrabold text-amber-600 dark:text-amber-400">R$ {selected.price.toFixed(2)}</span>
                <span className="text-sm text-gray-400">{selected.stock} em estoque</span>
              </div>
              <button onClick={() => { handleAdd(selected); setSelected(null); setCartOpen(true); }}
                disabled={selected.stock === 0}
                className="mt-4 w-full bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-white font-bold py-3 rounded-xl transition-colors">
                {selected.stock === 0 ? 'Esgotado' : 'Adicionar ao carrinho'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
