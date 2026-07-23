import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '../../api/client';
import { Search, Users, Download, Phone, Mail, Calendar, MessageCircle, UserPlus, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface BarberClient {
  id: string;
  name: string;
  email: string;
  phone?: string;
  profilePhotoUrl?: string;
  appointmentCount: number;
  lastVisit?: string;
}

const glassCard = {
  background: 'rgba(255,255,255,0.02)',
  border: '1px solid rgba(255,255,255,0.06)',
  backdropFilter: 'blur(16px)',
  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06), 0 4px 24px rgba(0,0,0,0.15)',
};

export function MeusClientesPage() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [showAdd, setShowAdd] = useState(false);
  const [newClient, setNewClient] = useState({ name: '', email: '', phone: '' });

  const addMutation = useMutation({
    mutationFn: (client: { name: string; email: string; phone?: string }) =>
      api.post('/barbers/clients', client).then(r => r.data),
    onSuccess: () => {
      toast.success('Cliente adicionado!');
      setShowAdd(false);
      setNewClient({ name: '', email: '', phone: '' });
      setTimeout(() => window.location.reload(), 1500);
    },
    onError: (error: any) => toast.error(error?.response?.data?.message || 'Erro ao adicionar cliente.'),
  });

  const handleAddClient = () => {
    if (!newClient.name.trim() || !newClient.email.trim()) return;
    addMutation.mutate({ name: newClient.name, email: newClient.email, phone: newClient.phone || undefined });
  };

  const { data, isLoading } = useQuery({
    queryKey: ['barber-clients', search, page],
    queryFn: () => api.get('/barbers/my-clients', { params: { search: search || undefined, page } }).then(r => r.data),
    staleTime: 30000,
  });

  const clients: BarberClient[] = data?.data ?? [];

  const exportCsv = () => {
    if (!clients.length) return;
    const header = 'Nome,Email,Telefone,Agendamentos,Ultima visita';
    const rows = clients.map(c =>
      `"${c.name}","${c.email}","${c.phone ?? ''}",${c.appointmentCount},"${c.lastVisit ? format(new Date(c.lastVisit), 'dd/MM/yyyy', { locale: ptBR }) : ''}"`
    );
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `clientes_${format(new Date(), 'yyyyMMdd')}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">

      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between mb-6 flex-wrap gap-3"
      >
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--text)', fontFamily: 'var(--font-display)' }}>Meus Clientes</h1>
          {data?.total != null && (
            <p className="text-xs mt-1" style={{ color: 'var(--text-faint)' }}>{data.total} cliente{data.total !== 1 ? 's' : ''} no total</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowAdd(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all hover:scale-105"
            style={{ color: '#4D9EFF', border: '1px solid rgba(77,158,255,0.25)', background: 'rgba(77,158,255,0.1)' }}
          >
            <UserPlus size={14} /> Adicionar
          </button>
          <button
            onClick={exportCsv}
            disabled={!clients.length}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium transition-all disabled:opacity-40"
            style={{ color: 'var(--text-muted)', border: '1px solid rgba(255,255,255,0.06)', background: 'rgba(255,255,255,0.03)' }}
          >
            <Download size={14} /> CSV
          </button>
        </div>
      </motion.div>

      {/* Busca */}
      <div className="relative mb-5">
        <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-faint)' }} />
        <input
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
          placeholder="Buscar por nome ou e-mail..."
          className="w-full pl-10 pr-4 py-3 rounded-2xl text-sm outline-none transition-all"
          style={{
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.06)',
            color: 'var(--text)',
            backdropFilter: 'blur(12px)',
          }}
        />
      </div>

      {/* Lista */}
      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-20 rounded-2xl animate-pulse" style={{ background: 'rgba(255,255,255,0.04)' }} />
          ))}
        </div>
      ) : clients.length === 0 ? (
        <div className="text-center py-20" style={{ color: 'var(--text-faint)' }}>
          <Users className="w-12 h-12 mx-auto mb-4 opacity-30" />
          <p className="text-base font-medium">
            {search ? 'Nenhum cliente encontrado para essa busca.' : 'Você ainda não tem clientes agendados.'}
          </p>
          {search && (
            <button onClick={() => setSearch('')} className="mt-3 text-sm hover:underline" style={{ color: 'var(--gold)' }}>
              Limpar busca
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="space-y-3">
            {clients.map((c, i) => (
              <motion.div
                key={c.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.03, duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                className="rounded-2xl p-4 flex items-center gap-4 transition-all hover:-translate-y-0.5"
                style={glassCard}
              >
                {/* Avatar */}
                {c.profilePhotoUrl ? (
                  <img src={c.profilePhotoUrl} alt="" className="w-12 h-12 rounded-full object-cover flex-shrink-0"
                    style={{ border: '2px solid var(--gold-line)' }} />
                ) : (
                  <div className="w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0"
                    style={{ background: 'var(--gold-soft)', border: '2px solid var(--gold-line)' }}>
                    <span className="font-bold text-lg" style={{ color: 'var(--gold)' }}>
                      {c.name[0].toUpperCase()}
                    </span>
                  </div>
                )}

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm truncate" style={{ color: 'var(--text)' }}>{c.name}</p>
                  <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                    <span className="flex items-center gap-1 text-[10px]" style={{ color: 'var(--text-faint)' }}>
                      <Mail size={10} /> {c.email}
                    </span>
                    {c.phone && (
                      <span className="flex items-center gap-1 text-[10px]" style={{ color: 'var(--text-faint)' }}>
                        <Phone size={10} /> {c.phone}
                      </span>
                    )}
                  </div>
                </div>

                {/* Stats + WhatsApp */}
                <div className="flex items-center gap-3 flex-shrink-0">
                  <div className="text-right space-y-1">
                    <div className="flex items-center justify-end gap-1.5">
                      <Calendar size={11} style={{ color: 'var(--gold)' }} />
                      <span className="text-sm font-bold" style={{ color: 'var(--text)' }}>
                        {c.appointmentCount}
                      </span>
                      <span className="text-[10px]" style={{ color: 'var(--text-faint)' }}>
                        {c.appointmentCount === 1 ? 'visita' : 'visitas'}
                      </span>
                    </div>
                    {c.lastVisit && (
                      <p className="text-[10px]" style={{ color: 'var(--text-faint)' }}>
                        Última: {format(new Date(c.lastVisit), 'dd/MM/yyyy', { locale: ptBR })}
                      </p>
                    )}
                  </div>
                  {c.phone ? (
                    <a
                      href={`https://wa.me/55${c.phone.replace(/\D/g, '')}?text=${encodeURIComponent(`Olá ${c.name}! Tudo bem?`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="WhatsApp"
                      className="flex items-center justify-center w-10 h-10 rounded-xl transition-all hover:scale-105 flex-shrink-0"
                      style={{ background: 'rgba(77,158,255,0.12)', color: '#4D9EFF', border: '1px solid rgba(77,158,255,0.2)' }}
                    >
                      <MessageCircle size={18} />
                    </a>
                  ) : (
                    <div title="Sem telefone"
                      className="flex items-center justify-center w-10 h-10 rounded-xl flex-shrink-0 cursor-not-allowed"
                      style={{ background: 'rgba(255,255,255,0.03)', color: 'var(--text-faint)', opacity: 0.4 }}>
                      <MessageCircle size={18} />
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
          </div>

          {/* Paginação */}
          {data?.pages > 1 && (
            <div className="flex items-center justify-center gap-3 mt-6">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-4 py-2 rounded-xl text-xs font-medium transition-all disabled:opacity-30"
                style={{ color: 'var(--text-muted)', border: '1px solid rgba(255,255,255,0.06)', background: 'rgba(255,255,255,0.03)' }}
              >
                Anterior
              </button>
              <span className="text-xs" style={{ color: 'var(--text-faint)' }}>{page} / {data.pages}</span>
              <button
                onClick={() => setPage(p => Math.min(data.pages, p + 1))}
                disabled={page === data.pages}
                className="px-4 py-2 rounded-xl text-xs font-medium transition-all disabled:opacity-30"
                style={{ color: 'var(--text-muted)', border: '1px solid rgba(255,255,255,0.06)', background: 'rgba(255,255,255,0.03)' }}
              >
                Próxima
              </button>
            </div>
          )}
        </>
      )}

      <AnimatePresence>
        {showAdd && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAdd(false)}
              className="fixed inset-0 z-40"
              style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-full max-w-sm p-6 rounded-2xl"
              style={{
                background: 'rgba(255,255,255,0.02)',
                border: '1px solid rgba(255,255,255,0.06)',
                backdropFilter: 'blur(20px)',
                boxShadow: '0 20px 60px rgba(0,0,0,0.35)',
              }}
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold" style={{ color: 'var(--text)', fontFamily: 'var(--font-display)' }}>
                  Adicionar Cliente
                </h2>
                <button
                  onClick={() => setShowAdd(false)}
                  className="p-1 hover:bg-white/5 rounded-lg transition-all"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-xs font-medium block mb-1.5" style={{ color: 'var(--text-faint)' }}>
                    Nome
                  </label>
                  <input
                    value={newClient.name}
                    onChange={e => setNewClient({ ...newClient, name: e.target.value })}
                    placeholder="Nome completo"
                    className="w-full px-3 py-2.5 rounded-xl text-sm outline-none"
                    style={{
                      background: 'rgba(255,255,255,0.03)',
                      border: '1px solid rgba(255,255,255,0.06)',
                      color: 'var(--text)',
                    }}
                  />
                </div>
                <div>
                  <label className="text-xs font-medium block mb-1.5" style={{ color: 'var(--text-faint)' }}>
                    E-mail
                  </label>
                  <input
                    value={newClient.email}
                    onChange={e => setNewClient({ ...newClient, email: e.target.value })}
                    type="email"
                    placeholder="email@exemplo.com"
                    className="w-full px-3 py-2.5 rounded-xl text-sm outline-none"
                    style={{
                      background: 'rgba(255,255,255,0.03)',
                      border: '1px solid rgba(255,255,255,0.06)',
                      color: 'var(--text)',
                    }}
                  />
                </div>
                <div>
                  <label className="text-xs font-medium block mb-1.5" style={{ color: 'var(--text-faint)' }}>
                    Telefone (opcional)
                  </label>
                  <input
                    value={newClient.phone}
                    onChange={e => setNewClient({ ...newClient, phone: e.target.value })}
                    placeholder="(11) 9999-9999"
                    className="w-full px-3 py-2.5 rounded-xl text-sm outline-none"
                    style={{
                      background: 'rgba(255,255,255,0.03)',
                      border: '1px solid rgba(255,255,255,0.06)',
                      color: 'var(--text)',
                    }}
                  />
                </div>
              </div>

              <div className="flex gap-2 mt-5">
                <button
                  onClick={() => setShowAdd(false)}
                  className="flex-1 px-4 py-2.5 rounded-xl text-xs font-medium transition-all"
                  style={{ color: 'var(--text-muted)', border: '1px solid rgba(255,255,255,0.06)', background: 'rgba(255,255,255,0.03)' }}
                >
                  Cancelar
                </button>
                <button
                  onClick={handleAddClient}
                  disabled={!newClient.name.trim() || !newClient.email.trim() || addMutation.isPending}
                  className="flex-1 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all disabled:opacity-50"
                  style={{ color: '#fff', background: '#4D9EFF' }}
                >
                  {addMutation.isPending ? 'Adicionando...' : 'Adicionar'}
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
