import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import { useAuth } from '../../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import {
  Shield, Package, Users, ShoppingCart, CheckCircle, X,
  Plus, Pencil, Trash2, Save, Clock, LogOut, Bell, Tag,
  AtSign, Phone, Mail, Send, Globe, Search, Download, UserCircle, Camera, Check
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const CATEGORIES = ['Cuidados', 'Ferramentas', 'Acessorios', 'Outros'];
const CATEGORY_LABELS: Record<string, string> = {
  Cuidados: 'Cuidados', Ferramentas: 'Ferramentas', Acessorios: 'Acessórios', Outros: 'Outros'
};

type AdminTab = 'solicitacoes' | 'produtos' | 'loja-info' | 'notificacoes' | 'pedidos' | 'admins' | 'clientes';

interface Product {
  id: string; name: string; description?: string; price: number;
  category: string; imageUrl?: string; stock: number; isFeatured: boolean; isActive: boolean;
}
interface AdminReq {
  id: string; name: string; email: string; reason?: string;
  status: string; reviewedAt?: string; reviewNote?: string; createdAt: string;
}

const emptyForm = { name: '', description: '', price: '', category: 'Outros', stock: '0', isFeatured: false, image: null as File | null };

export function AdminPanelPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [tab, setTab] = useState<AdminTab>('solicitacoes');
  const [modal, setModal] = useState<{ open: boolean; editing: Product | null }>({ open: false, editing: null });
  const [form, setForm] = useState(emptyForm);
  const [preview, setPreview] = useState<string | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [clientSearch, setClientSearch] = useState('');
  const [clientPage, setClientPage] = useState(1);
  const [packsModalOpen, setPacksModalOpen] = useState(false);

  // Notificações
  const [notif, setNotif] = useState({ title: '', message: '', target: 'all', actionUrl: '', email: '' });

  // Informações da Loja
  const [storeForm, setStoreForm] = useState({
    storeName: '', description: '', promoBannerText: '', promoLinkUrl: '',
    promoActive: false, contactEmail: '', contactWhatsApp: '', instagramUrl: '',
    visualStyle: 'Dark Neon',
    bannerImage: null as File | null,
  });
  const [storeBannerPreview, setStoreBannerPreview] = useState<string | null>(null);

  const { data: products = [] } = useQuery<Product[]>({
    queryKey: ['admin-products'],
    queryFn: () => api.get('/store/products').then(r => r.data),
    enabled: tab === 'produtos',
  });

  const { data: requests = [] } = useQuery<AdminReq[]>({
    queryKey: ['admin-requests'],
    queryFn: () => api.get('/admin/auth/requests').then(r => r.data),
    enabled: tab === 'solicitacoes',
    refetchInterval: 30000,
  });

  const { data: orders = [] } = useQuery({
    queryKey: ['admin-orders'],
    queryFn: () => api.get('/admin/orders').then(r => r.data),
    enabled: tab === 'pedidos',
  });

  const { data: admins = [] } = useQuery({
    queryKey: ['admin-list'],
    queryFn: () => api.get('/admin/auth/admins').then(r => r.data),
    enabled: tab === 'admins',
  });

  const { data: clientsData } = useQuery({
    queryKey: ['admin-clients', clientSearch, clientPage],
    queryFn: () => api.get('/admin/clients', { params: { search: clientSearch || undefined, page: clientPage } }).then(r => r.data),
    enabled: tab === 'clientes',
  });
  const clients: any[] = clientsData?.data ?? [];

  const exportClientsCsv = () => {
    if (!clients.length) return;
    const header = 'Nome,Email,Telefone,Agendamentos';
    const rows = clients.map((c: any) =>
      `"${c.name}","${c.email}","${c.phone ?? ''}",${c.appointmentCount}`
    );
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `clientes_${format(new Date(), 'yyyyMMdd')}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  const { data: storeInfo } = useQuery({
    queryKey: ['admin-store-info'],
    queryFn: () => api.get('/admin/store/info').then(r => r.data),
    enabled: tab === 'loja-info',
  });

  useEffect(() => {
    if (!storeInfo) return;
    setStoreForm(f => ({
      ...f,
      storeName: storeInfo.storeName ?? '',
      description: storeInfo.description ?? '',
      promoBannerText: storeInfo.promoBannerText ?? '',
      promoLinkUrl: storeInfo.promoLinkUrl ?? '',
      promoActive: storeInfo.promoActive ?? false,
      contactEmail: storeInfo.contactEmail ?? '',
      contactWhatsApp: storeInfo.contactWhatsApp ?? '',
      instagramUrl: storeInfo.instagramUrl ?? '',
      visualStyle: storeInfo.visualStyle ?? 'Dark Neon',
    }));
  }, [storeInfo]);

  const { data: notifHistory = [] } = useQuery({
    queryKey: ['notif-history'],
    queryFn: () => api.get('/admin/notifications/history').then(r => r.data),
    enabled: tab === 'notificacoes',
  });

  const saveStoreInfoMutation = useMutation({
    mutationFn: async () => {
      const fd = new FormData();
      Object.entries(storeForm).forEach(([k, v]) => {
        if (k === 'bannerImage') { if (v) fd.append('bannerImage', v as File); }
        else fd.append(k, String(v));
      });
      return api.put('/admin/store/info', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
    },
    onSuccess: () => { toast.success('Informações da loja salvas!'); qc.invalidateQueries({ queryKey: ['admin-store-info'] }); qc.invalidateQueries({ queryKey: ['store-info'] }); },
    onError: () => toast.error('Erro ao salvar.'),
  });

  const broadcastMutation = useMutation({
    mutationFn: () => api.post('/admin/notifications/broadcast', {
      title: notif.title,
      message: notif.message,
      target: notif.target,
      actionUrl: notif.actionUrl || null,
      email: notif.target === 'specific' ? notif.email : null,
    }),
    onSuccess: (res: any) => {
      toast.success(res.data.message ?? 'Notificação enviada!');
      setNotif({ title: '', message: '', target: 'all', actionUrl: '', email: '' });
      qc.invalidateQueries({ queryKey: ['notif-history'] });
    },
    onError: () => toast.error('Erro ao enviar notificação.'),
  });

  const pending = (requests as AdminReq[]).filter(r => r.status === 'Pending');

  // Produtos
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
      if (modal.editing) await api.put(`/admin/products/${modal.editing.id}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      else await api.post('/admin/products', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
    },
    onSuccess: () => { toast.success(modal.editing ? 'Produto atualizado!' : 'Produto criado!'); setModal({ open: false, editing: null }); qc.invalidateQueries({ queryKey: ['admin-products'] }); qc.invalidateQueries({ queryKey: ['store-products'] }); },
    onError: () => toast.error('Erro ao salvar produto.'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/products/${id}`),
    onSuccess: () => { toast.success('Produto removido.'); qc.invalidateQueries({ queryKey: ['admin-products'] }); },
  });

  // Solicitações
  const approveMutation = useMutation({
    mutationFn: ({ id, note }: { id: string; note: string }) => api.post(`/admin/auth/requests/${id}/approve`, { note }),
    onSuccess: (_, { id }) => { toast.success('Administrador aprovado!'); qc.invalidateQueries({ queryKey: ['admin-requests'] }); },
    onError: () => toast.error('Erro ao aprovar.'),
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, note }: { id: string; note: string }) => api.post(`/admin/auth/requests/${id}/reject`, { note }),
    onSuccess: () => { toast.success('Solicitação rejeitada.'); qc.invalidateQueries({ queryKey: ['admin-requests'] }); },
    onError: () => toast.error('Erro ao rejeitar.'),
  });

  const openCreate = () => { setForm(emptyForm); setPreview(null); setModal({ open: true, editing: null }); };
  const openEdit = (p: Product) => {
    setForm({ name: p.name, description: p.description ?? '', price: String(p.price), category: p.category, stock: String(p.stock), isFeatured: p.isFeatured, image: null });
    setPreview(p.imageUrl ?? null);
    setModal({ open: true, editing: p });
  };

  const handleLogout = async () => { await logout(); navigate('/admin/login'); };

  const STATUS_COLORS: Record<string, string> = {
    Pending: 'bg-amber-100 text-amber-700',
    Approved: 'bg-green-100 text-green-700',
    Rejected: 'bg-red-100 text-red-700',
  };
  const STATUS_LABELS: Record<string, string> = { Pending: 'Pendente', Approved: 'Aprovado', Rejected: 'Rejeitado' };

  return (
    <div className="min-h-screen" style={{ background: '#0a0a0a' }}>
      {/* Header */}
      <header className="sticky top-0 z-40" style={{ background: 'rgba(10,10,10,0.85)', backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'rgba(245,158,11,0.12)', border: '1px solid rgba(245,158,11,0.15)' }}>
              <Shield className="w-4 h-4 text-amber-400" />
            </div>
            <span className="font-bold text-white text-sm tracking-wide">Painel Admin</span>
            <span className="text-zinc-600 text-xs">· {user?.name}</span>
          </div>
          <button onClick={handleLogout} className="flex items-center gap-2 text-zinc-500 hover:text-zinc-300 text-xs transition-colors">
            <LogOut size={13} /> Sair
          </button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {/* Tabs */}
        <div translate="no" className="flex gap-1 p-1.5 mb-8 w-fit flex-wrap rounded-2xl" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.05)' }}>
          {([
            { id: 'solicitacoes', label: 'Solicitações',   icon: <Clock        size={14} />, badge: pending.length },
            { id: 'loja-info',    label: 'Info da Loja',   icon: <Tag          size={14} /> },
            { id: 'produtos',     label: 'Produtos',        icon: <Package      size={14} /> },
            { id: 'notificacoes', label: 'Notificações',    icon: <Bell         size={14} /> },
            { id: 'pedidos',      label: 'Pedidos',         icon: <ShoppingCart size={14} /> },
            { id: 'clientes',     label: 'Clientes',        icon: <UserCircle   size={14} /> },
            { id: 'admins',       label: 'Admins',          icon: <Users        size={14} /> },
          ] as const).map(t => (
            <button key={t.id} onClick={() => setTab(t.id as AdminTab)}
              className="relative flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all"
              style={tab === t.id
                ? { background: 'rgba(255,255,255,0.07)', backdropFilter: 'blur(12px)', color: '#f59e0b', border: '1px solid rgba(255,255,255,0.08)' }
                : { color: '#71717a', border: '1px solid transparent' }
              }>
              {t.icon} {t.label}
              {'badge' in t && t.badge > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-xs rounded-full flex items-center justify-center font-bold">
                  {t.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* ── SOLICITAÇÕES ── */}
        {tab === 'solicitacoes' && (
          <div>
            <h2 className="text-xl font-bold text-white mb-5">Solicitações de acesso admin</h2>
            {requests.length === 0 ? (
              <div className="text-center py-16 text-gray-600">
                <Shield className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p>Nenhuma solicitação ainda.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {(requests as AdminReq[]).map(req => (
                  <div key={req.id} className="glass-card !rounded-2xl p-5">
                    <div className="flex items-start justify-between gap-4 flex-wrap">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3 mb-1 flex-wrap">
                          <p className="font-bold text-white">{req.name}</p>
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[req.status]}`}>
                            {STATUS_LABELS[req.status]}
                          </span>
                        </div>
                        <p className="text-sm text-gray-400">{req.email}</p>
                        {req.reason && <p className="text-sm text-gray-500 mt-2 italic">"{req.reason}"</p>}
                        <p className="text-xs text-gray-600 mt-2">
                          Solicitado em {format(new Date(req.createdAt), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                        </p>
                        {req.reviewedAt && req.reviewNote && (
                          <p className="text-xs text-gray-600 mt-1">Nota: {req.reviewNote}</p>
                        )}
                      </div>

                      {req.status === 'Pending' && (
                        <div className="flex flex-col gap-2 flex-shrink-0 min-w-48">
                          <input
                            placeholder="Nota para o solicitante (opcional)"
                            className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-xs focus:outline-none focus:ring-1 focus:ring-amber-500"
                            onChange={e => setReviewNote(e.target.value)}
                          />
                          <div className="flex gap-2">
                            <button
                              onClick={() => approveMutation.mutate({ id: req.id, note: reviewNote })}
                              disabled={approveMutation.isPending}
                              className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-green-600 hover:bg-green-500 text-white text-xs font-bold transition-colors disabled:opacity-50">
                              <CheckCircle size={13} /> Aprovar
                            </button>
                            <button
                              onClick={() => rejectMutation.mutate({ id: req.id, note: reviewNote })}
                              disabled={rejectMutation.isPending}
                              className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-red-900/50 hover:bg-red-800 text-red-400 text-xs font-bold transition-colors disabled:opacity-50">
                              <X size={13} /> Rejeitar
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── PRODUTOS ── */}
        {tab === 'produtos' && (
          <div>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-bold text-white">Produtos da Loja</h2>
              <Button onClick={openCreate}><Plus size={14} /> Novo produto</Button>
            </div>
            {products.length === 0 ? (
              <div className="text-center py-16 text-gray-600">
                <Package className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p>Nenhum produto cadastrado.</p>
                <button onClick={openCreate} className="mt-3 text-amber-400 text-sm hover:underline">Criar primeiro produto</button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {products.map(p => (
                  <div key={p.id} className="glass-card !rounded-2xl overflow-hidden">
                    {p.imageUrl ? (
                      <img src={p.imageUrl} alt={p.name} className="w-full h-36 object-cover" />
                    ) : (
                      <div className="w-full h-36 bg-white/[0.04] flex items-center justify-center">
                        <Package size={28} className="text-gray-600" />
                      </div>
                    )}
                    <div className="p-4">
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <p className="font-semibold text-white text-sm truncate flex-1">{p.name}</p>
                        {p.isFeatured && <span className="text-xs bg-amber-500/20 text-amber-400 px-2 py-0.5 rounded-full flex-shrink-0">Destaque</span>}
                      </div>
                      <p className="text-xs text-gray-500 mb-2">{CATEGORY_LABELS[p.category] ?? p.category} · {p.stock} em estoque</p>
                      <p className="text-lg font-extrabold text-amber-400 mb-3">R$ {p.price.toFixed(2)}</p>
                      <div className="flex gap-2">
                        <button onClick={() => openEdit(p)}
                          className="flex-1 flex items-center justify-center gap-1 py-2 rounded-xl bg-white/[0.05] text-zinc-400 hover:bg-white/[0.08] text-xs font-medium transition-colors">
                          <Pencil size={11} /> Editar
                        </button>
                        <button onClick={() => { if (confirm('Remover?')) deleteMutation.mutate(p.id); }}
                          className="px-3 py-2 rounded-xl bg-red-900/30 text-red-500 hover:bg-red-900/50 transition-colors">
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── PEDIDOS ── */}
        {tab === 'pedidos' && (
          <div>
            <h2 className="text-xl font-bold text-white mb-5">Pedidos da Loja</h2>
            {orders.length === 0 ? (
              <div className="text-center py-16 text-gray-600">
                <ShoppingCart className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p>Nenhum pedido ainda.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {(orders as any[]).map(o => (
                  <div key={o.id} className="glass-card !rounded-2xl p-5 flex items-center justify-between gap-4 flex-wrap">
                    <div>
                      <p className="font-semibold text-white text-sm">{o.customerName ?? 'Cliente'}</p>
                      <p className="text-xs text-gray-500">{o.customerEmail} · {o.itemCount} item(s)</p>
                      <p className="text-xs text-gray-600 mt-1">{format(new Date(o.createdAt), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-extrabold text-amber-400">R$ {Number(o.total).toFixed(2)}</p>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${o.status === 'Paid' ? 'bg-green-900/40 text-green-400' : o.status === 'Cancelled' ? 'bg-red-900/40 text-red-400' : 'bg-amber-900/40 text-amber-400'}`}>
                        {o.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── INFO DA LOJA ── */}
        {tab === 'loja-info' && (
          <div className="max-w-2xl">
            <h2 className="text-xl font-bold text-white mb-5">Informações da Loja</h2>
            <div className="glass-card !rounded-2xl p-6 space-y-5">

              {/* Banner */}
              <div>
                <label className="block text-xs text-gray-400 mb-2">Banner principal da loja</label>
                <div className="relative">
                  {(storeBannerPreview ?? storeInfo?.bannerUrl) ? (
                    <img src={storeBannerPreview ?? storeInfo?.bannerUrl} alt="banner" className="w-full h-40 object-cover rounded-xl" />
                  ) : (
                    <div className="w-full h-40 bg-gray-800 rounded-xl flex items-center justify-center border-2 border-dashed border-white/[0.08]">
                      <Tag size={28} className="text-gray-600" />
                    </div>
                  )}
                  <label className="absolute bottom-2 right-2 bg-amber-500 text-white text-xs px-3 py-1.5 rounded-lg cursor-pointer hover:bg-amber-600 transition-colors">
                    Trocar banner
                    <input type="file" accept="image/*" className="hidden" onChange={e => {
                      const f = e.target.files?.[0];
                      if (f) { setStoreForm(s => ({ ...s, bannerImage: f })); setStoreBannerPreview(URL.createObjectURL(f)); }
                    }} />
                  </label>
                </div>
              </div>

              <DarkField label="Nome da loja" value={storeForm.storeName} onChange={v => setStoreForm(s => ({ ...s, storeName: v }))} placeholder="Flow Loja" />

              <div>
                <label className="block text-xs text-gray-400 mb-1">Descrição</label>
                <textarea value={storeForm.description} onChange={e => setStoreForm(s => ({ ...s, description: e.target.value }))}
                  rows={3} placeholder="Fale sobre a loja, diferenciais, missão..."
                  className="w-full px-4 py-3 rounded-xl bg-white/[0.04] border border-white/[0.06] text-white placeholder-zinc-600 focus:outline-none focus:ring-1 focus:ring-amber-500/50 backdrop-blur-sm text-sm resize-none" />
              </div>

              <div className="border-t border-white/[0.04] pt-4">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">Banner promocional</p>
                <label className="flex items-center gap-3 mb-3 cursor-pointer">
                  <input type="checkbox" checked={storeForm.promoActive} onChange={e => setStoreForm(s => ({ ...s, promoActive: e.target.checked }))}
                    className="w-4 h-4 accent-amber-500" />
                  <span className="text-sm text-gray-300">Ativar banner promocional no topo da loja</span>
                </label>
                <DarkField label="Texto do banner" value={storeForm.promoBannerText} onChange={v => setStoreForm(s => ({ ...s, promoBannerText: v }))} placeholder="Ex: 🔥 Frete grátis acima de R$150!" />
                <div className="mt-3">
                  <DarkField label="Link do botão (opcional)" value={storeForm.promoLinkUrl} onChange={v => setStoreForm(s => ({ ...s, promoLinkUrl: v }))} placeholder="https://..." />
                </div>
              </div>

              <div className="border-t border-white/[0.04] pt-4">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">Contato</p>
                <div className="space-y-3">
                  <div className="relative">
                    <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                    <input value={storeForm.contactEmail} onChange={e => setStoreForm(s => ({ ...s, contactEmail: e.target.value }))}
                      placeholder="contato@barbershop.com" type="email"
                      className="w-full pl-9 pr-4 py-3 rounded-xl bg-white/[0.04] border border-white/[0.06] text-white placeholder-zinc-600 focus:outline-none focus:ring-1 focus:ring-amber-500/50 backdrop-blur-sm text-sm" />
                  </div>
                  <div className="relative">
                    <Phone size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                    <input value={storeForm.contactWhatsApp} onChange={e => setStoreForm(s => ({ ...s, contactWhatsApp: e.target.value }))}
                      placeholder="(11) 99999-9999"
                      className="w-full pl-9 pr-4 py-3 rounded-xl bg-white/[0.04] border border-white/[0.06] text-white placeholder-zinc-600 focus:outline-none focus:ring-1 focus:ring-amber-500/50 backdrop-blur-sm text-sm" />
                  </div>
                  <div className="relative">
                    <AtSign size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                    <input value={storeForm.instagramUrl} onChange={e => setStoreForm(s => ({ ...s, instagramUrl: e.target.value }))}
                      placeholder="https://instagram.com/sua_loja"
                      className="w-full pl-9 pr-4 py-3 rounded-xl bg-white/[0.04] border border-white/[0.06] text-white placeholder-zinc-600 focus:outline-none focus:ring-1 focus:ring-amber-500/50 backdrop-blur-sm text-sm" />
                  </div>
                </div>
              </div>

              <div className="border-t border-white/[0.04] pt-4">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">Aparência do Agendamento</p>
                <button 
                  onClick={() => setPacksModalOpen(true)} 
                  className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-white/[0.04] border border-white/[0.06] hover:bg-white/[0.08] transition-colors text-left"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-amber-500/20 flex items-center justify-center text-amber-500">
                      <Camera size={16} />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-white">Estilo Visual dos Serviços (Packs)</p>
                      <p className="text-xs text-zinc-500">Altere o tema visual dos serviços</p>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-amber-500 bg-amber-500/10 px-2 py-1 rounded-lg">
                    {storeForm.visualStyle}
                  </span>
                </button>
              </div>

              <Button onClick={() => saveStoreInfoMutation.mutate()} loading={saveStoreInfoMutation.isPending} className="w-full" size="lg">
                <Save size={14} /> Salvar informações da loja
              </Button>
            </div>
          </div>
        )}

        {/* ── NOTIFICAÇÕES ── */}
        {tab === 'notificacoes' && (
          <div className="max-w-2xl">
            <h2 className="text-xl font-bold text-white mb-5">Enviar Notificação</h2>

            <div className="glass-card !rounded-2xl p-6 mb-6 space-y-4">
              <div>
                <label className="block text-xs text-gray-400 mb-2">Destinatários</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'all',      label: 'Todos' },
                    { id: 'barbers',  label: 'Barbeiros' },
                    { id: 'clients',  label: 'Clientes' },
                    { id: 'specific', label: 'E-mail específico' },
                  ].map(t => (
                    <button key={t.id} onClick={() => setNotif(n => ({ ...n, target: t.id }))}
                      className={`py-2 px-3 rounded-xl text-xs font-medium border transition-all ${notif.target === t.id ? 'border-amber-500 bg-amber-500/20 text-amber-400' : 'border-white/[0.06] text-zinc-500 hover:border-white/[0.12] hover:text-zinc-300'}`}>
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {notif.target === 'specific' && (
                <div className="relative">
                  <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                  <input value={notif.email} onChange={e => setNotif(n => ({ ...n, email: e.target.value }))}
                    placeholder="usuario@email.com" type="email"
                    className="w-full pl-9 pr-4 py-3 rounded-xl bg-white/[0.04] border border-white/[0.06] text-white placeholder-zinc-600 focus:outline-none focus:ring-1 focus:ring-amber-500/50 backdrop-blur-sm text-sm" />
                </div>
              )}

              <DarkField label="Título *" value={notif.title} onChange={v => setNotif(n => ({ ...n, title: v }))} placeholder="Ex: Novidade na loja! 🎉" />

              <div>
                <label className="block text-xs text-gray-400 mb-1">Mensagem *</label>
                <textarea value={notif.message} onChange={e => setNotif(n => ({ ...n, message: e.target.value }))}
                  rows={4} placeholder="Escreva a mensagem que os usuários verão na notificação..."
                  className="w-full px-4 py-3 rounded-xl bg-white/[0.04] border border-white/[0.06] text-white placeholder-zinc-600 focus:outline-none focus:ring-1 focus:ring-amber-500/50 backdrop-blur-sm text-sm resize-none" />
                <p className="text-xs text-gray-600 mt-1">{notif.message.length} caracteres</p>
              </div>

              <div className="relative">
                <Globe size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                <input value={notif.actionUrl} onChange={e => setNotif(n => ({ ...n, actionUrl: e.target.value }))}
                  placeholder="Link ao clicar (ex: /loja)"
                  className="w-full pl-9 pr-4 py-3 rounded-xl bg-white/[0.04] border border-white/[0.06] text-white placeholder-zinc-600 focus:outline-none focus:ring-1 focus:ring-amber-500/50 backdrop-blur-sm text-sm" />
              </div>

              {/* Preview */}
              {(notif.title || notif.message) && (
                <div className="glass-card !rounded-xl p-4">
                  <p className="text-xs text-gray-500 mb-2">Preview da notificação</p>
                  <p className="text-sm font-semibold text-white">{notif.title || 'Título...'}</p>
                  <p className="text-xs text-gray-400 mt-0.5">{notif.message || 'Mensagem...'}</p>
                </div>
              )}

              <Button
                onClick={() => broadcastMutation.mutate()}
                loading={broadcastMutation.isPending}
                disabled={!notif.title || !notif.message || (notif.target === 'specific' && !notif.email)}
                className="w-full" size="lg"
              >
                <Send size={14} /> Enviar notificação
              </Button>
            </div>

            {/* Histórico */}
            {(notifHistory as any[]).length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-3">Histórico recente</h3>
                <div className="space-y-2">
                  {(notifHistory as any[]).map((n: any, i: number) => (
                    <div key={i} className="glass-card !rounded-xl p-4 flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-white truncate">{n.title}</p>
                        <p className="text-xs text-gray-500 truncate">{n.message}</p>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="text-xs text-amber-400 font-medium">{n.count} enviadas</p>
                        <p className="text-xs text-gray-600">{format(new Date(n.sentAt), 'dd/MM/yyyy', { locale: ptBR })}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── CLIENTES ── */}
        {tab === 'clientes' && (
          <div>
            <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
              <h2 className="text-xl font-bold text-white">
                Clientes
                {clientsData?.total != null && (
                  <span className="ml-2 text-sm font-normal text-gray-500">{clientsData.total} cadastrados</span>
                )}
              </h2>
              <button
                onClick={exportClientsCsv}
                disabled={!clients.length}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-white text-sm font-medium transition-colors disabled:opacity-40">
                <Download size={14} /> Exportar CSV
              </button>
            </div>

            <div className="relative mb-4">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
              <input
                value={clientSearch}
                onChange={e => { setClientSearch(e.target.value); setClientPage(1); }}
                placeholder="Buscar por nome ou e-mail..."
                className="w-full pl-9 pr-4 py-3 rounded-xl bg-white/[0.04] border border-white/[0.06] text-white placeholder-zinc-600 focus:outline-none focus:ring-1 focus:ring-amber-500/50 text-sm"
              />
            </div>

            {clients.length === 0 ? (
              <div className="text-center py-16 text-gray-600">
                <UserCircle className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p>Nenhum cliente encontrado.</p>
              </div>
            ) : (
              <>
                <div className="space-y-3">
                  {clients.map((c: any) => (
                    <div key={c.id} className="glass-card !rounded-2xl p-4 flex items-center gap-4">
                      {c.profilePhotoUrl ? (
                        <img src={c.profilePhotoUrl} alt="" className="w-10 h-10 rounded-full object-cover flex-shrink-0" />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-amber-500/20 border border-amber-500/20 flex items-center justify-center flex-shrink-0">
                          <span className="text-amber-400 font-bold text-sm">{c.name[0].toUpperCase()}</span>
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-white truncate">{c.name}</p>
                        <p className="text-xs text-gray-500 truncate">{c.email}{c.phone ? ` · ${c.phone}` : ''}</p>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="text-sm font-semibold text-amber-400">{c.appointmentCount} agend.</p>
                      </div>
                    </div>
                  ))}
                </div>

                {clientsData?.pages > 1 && (
                  <div className="flex items-center justify-center gap-2 mt-5">
                    <button onClick={() => setClientPage(p => Math.max(1, p - 1))} disabled={clientPage === 1}
                      className="px-4 py-2 rounded-xl bg-white/[0.04] border border-white/[0.06] text-zinc-400 hover:text-white disabled:opacity-30 text-sm transition-colors">
                      Anterior
                    </button>
                    <span className="text-gray-500 text-sm">{clientPage} / {clientsData.pages}</span>
                    <button onClick={() => setClientPage(p => Math.min(clientsData.pages, p + 1))} disabled={clientPage === clientsData.pages}
                      className="px-4 py-2 rounded-xl bg-white/[0.04] border border-white/[0.06] text-zinc-400 hover:text-white disabled:opacity-30 text-sm transition-colors">
                      Próxima
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* ── ADMINS ── */}
        {tab === 'admins' && (
          <div>
            <h2 className="text-xl font-bold text-white mb-5">Administradores ativos</h2>
            <div className="space-y-3">
              {(admins as any[]).map(a => (
                <div key={a.id} className="glass-card !rounded-2xl p-5 flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/20 flex items-center justify-center flex-shrink-0">
                    <span className="text-amber-400 font-bold text-sm">{a.name[0]}</span>
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-white">{a.name} {a.id === user?.id && <span className="text-xs text-amber-400 ml-1">(você)</span>}</p>
                    <p className="text-xs text-gray-500">{a.email}</p>
                  </div>
                  <p className="text-xs text-gray-600">{format(new Date(a.createdAt), 'dd/MM/yyyy', { locale: ptBR })}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Modal produto */}
      {modal.open && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="glass-panel !rounded-3xl p-6 max-w-md w-full shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-bold text-white">{modal.editing ? 'Editar produto' : 'Novo produto'}</h2>
              <button onClick={() => setModal({ open: false, editing: null })} className="text-gray-500 hover:text-gray-300">
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs text-gray-400 mb-1">Foto do produto</label>
                <div className="relative">
                  {preview ? (
                    <img src={preview} alt="" className="w-full h-40 object-cover rounded-xl" />
                  ) : (
                    <div className="w-full h-40 bg-gray-800 rounded-xl flex items-center justify-center border-2 border-dashed border-white/[0.08]">
                      <Package size={28} className="text-gray-600" />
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
              <DarkField label="Nome *" value={form.name} onChange={v => setForm(d => ({ ...d, name: v }))} placeholder="Ex: Pomada Modeladora" />
              <div>
                <label className="block text-xs text-gray-400 mb-1">Descrição</label>
                <textarea value={form.description} onChange={e => setForm(d => ({ ...d, description: e.target.value }))}
                  rows={2} placeholder="Descreva o produto..."
                  className="w-full px-4 py-3 rounded-xl bg-white/[0.04] border border-white/[0.06] text-white placeholder-zinc-600 focus:outline-none focus:ring-1 focus:ring-amber-500/50 backdrop-blur-sm resize-none text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <DarkField label="Preço (R$) *" value={form.price} onChange={v => setForm(d => ({ ...d, price: v }))} placeholder="0.00" type="number" />
                <DarkField label="Estoque *" value={form.stock} onChange={v => setForm(d => ({ ...d, stock: v }))} placeholder="0" type="number" />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Categoria</label>
                <select value={form.category} onChange={e => setForm(d => ({ ...d, category: e.target.value }))}
                  className="w-full px-4 py-3 rounded-xl bg-gray-800 border border-gray-700 text-white focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm">
                  {CATEGORIES.map(c => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}
                </select>
              </div>
              <label className="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" checked={form.isFeatured} onChange={e => setForm(d => ({ ...d, isFeatured: e.target.checked }))}
                  className="w-4 h-4 accent-amber-500" />
                <span className="text-sm text-gray-300">Produto em destaque</span>
              </label>
            </div>

            <div className="flex gap-3 mt-6">
              <Button variant="secondary" onClick={() => setModal({ open: false, editing: null })}>Cancelar</Button>
              <Button onClick={() => saveMutation.mutate()} loading={saveMutation.isPending}
                disabled={!form.name || !form.price} className="flex-1">
                <Save size={14} /> Salvar
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Packs Visuais */}
      {packsModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
          <div className="glass-panel !rounded-3xl p-6 max-w-2xl w-full shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2 text-white">
                <Camera size={20} className="text-amber-500" />
                <h2 className="text-xl font-bold">Estilo Visual dos Serviços (Packs)</h2>
              </div>
              <button onClick={() => setPacksModalOpen(false)} className="text-gray-500 hover:text-white transition-colors">
                <X size={20} />
              </button>
            </div>
            
            <p className="text-sm text-zinc-400 mb-6">
              Escolha o visual que melhor representa a sua barbearia. As capas dos seus serviços serão atualizadas automaticamente.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { id: 'Dark Neon', desc: 'Moderno, com letreiros luminosos.', bg: '/packs/neon/pack-neon.jpg' },
                { id: 'Realista', desc: 'Fotos humanas com alta qualidade.', bg: '/packs/human/pack-human.jpg' },
                { id: 'Minimalista', desc: 'Cores claras e sofisticado.', bg: '/packs/minimalist/pack-minimalist.jpg' },
                { id: 'Old School', desc: 'Estilo vintage clássico.', bg: '/packs/vintage/pack-vintage.jpg' },
                { id: 'Graffiti', desc: 'Cultura urbana e arte de rua.', bg: '/packs/catalog/service_image_1.jpg' },
                { id: 'Premium Gold', desc: 'Mármore escuro com detalhes dourados.', bg: '/packs/catalog/service_image_19.jpg' }
              ].map(pack => (
                <div 
                  key={pack.id}
                  onClick={() => {
                    setStoreForm(s => ({ ...s, visualStyle: pack.id }));
                    setPacksModalOpen(false);
                    toast.success(`Estilo ${pack.id} aplicado com sucesso!`);
                  }}
                  className={`relative cursor-pointer rounded-2xl overflow-hidden h-40 border-2 transition-all ${storeForm.visualStyle === pack.id ? 'border-amber-500 scale-[1.02]' : 'border-white/[0.05] hover:border-white/[0.2]'}`}
                >
                  <img src={pack.bg} alt={pack.id} className="absolute inset-0 w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black via-black/80 to-transparent" />
                  
                  {storeForm.visualStyle === pack.id && (
                    <div className="absolute top-3 right-3 bg-amber-500 text-black p-1 rounded-full">
                      <Check size={14} strokeWidth={3} />
                    </div>
                  )}

                  <div className="absolute bottom-0 left-0 w-full p-4">
                    <h3 className="text-white font-bold mb-0.5">{pack.id}</h3>
                    <p className="text-xs text-zinc-400 line-clamp-1">{pack.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

function DarkField({ label, value, onChange, placeholder, type = 'text' }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string;
}) {
  return (
    <div>
      <label className="block text-xs text-gray-400 mb-1">{label}</label>
      <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
        className="w-full px-4 py-3 rounded-xl bg-white/[0.04] border border-white/[0.06] text-white placeholder-zinc-600 focus:outline-none focus:ring-1 focus:ring-amber-500/50 backdrop-blur-sm text-sm" />
    </div>
  );
}
