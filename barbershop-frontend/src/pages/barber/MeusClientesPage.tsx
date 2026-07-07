import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';
import { Search, Users, Download, Phone, Mail, Calendar, MessageCircle } from 'lucide-react';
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

export function MeusClientesPage() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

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
    a.href = url;
    a.download = `clientes_${format(new Date(), 'yyyyMMdd')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">

      {/* Header */}
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div>
          <h1 className="text-3xl font-extrabold text-gray-900 dark:text-white">Meus Clientes</h1>
          {data?.total != null && (
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{data.total} cliente{data.total !== 1 ? 's' : ''} no total</p>
          )}
        </div>
        <button
          onClick={exportCsv}
          disabled={!clients.length}
          className="flex items-center gap-2 px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 text-sm font-medium transition-colors disabled:opacity-40">
          <Download size={15} /> Exportar CSV
        </button>
      </div>

      {/* Busca */}
      <div className="relative mb-5">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
          placeholder="Buscar por nome ou e-mail..."
          className="w-full pl-10 pr-4 py-3 rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm shadow-sm"
        />
      </div>

      {/* Lista */}
      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-20 bg-white dark:bg-gray-800 rounded-2xl animate-pulse border border-gray-100 dark:border-gray-700" />
          ))}
        </div>
      ) : clients.length === 0 ? (
        <div className="text-center py-20 text-gray-400">
          <Users className="w-12 h-12 mx-auto mb-4 opacity-30" />
          <p className="text-base font-medium">
            {search ? 'Nenhum cliente encontrado para essa busca.' : 'Você ainda não tem clientes agendados.'}
          </p>
          {search && (
            <button onClick={() => setSearch('')} className="mt-3 text-amber-500 text-sm hover:underline">
              Limpar busca
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="space-y-3">
            {clients.map(c => (
              <div key={c.id} className="bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-2xl p-4 flex items-center gap-4 shadow-sm hover:shadow-md transition-shadow">
                {/* Avatar */}
                {c.profilePhotoUrl ? (
                  <img src={c.profilePhotoUrl} alt="" className="w-12 h-12 rounded-full object-cover flex-shrink-0 ring-2 ring-amber-200 dark:ring-amber-800" />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-700 flex items-center justify-center flex-shrink-0">
                    <span className="text-amber-600 dark:text-amber-400 font-bold text-lg">
                      {c.name[0].toUpperCase()}
                    </span>
                  </div>
                )}

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-gray-900 dark:text-white truncate">{c.name}</p>
                  <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                    <span className="flex items-center gap-1 text-xs text-gray-400">
                      <Mail size={11} /> {c.email}
                    </span>
                    {c.phone && (
                      <span className="flex items-center gap-1 text-xs text-gray-400">
                        <Phone size={11} /> {c.phone}
                      </span>
                    )}
                  </div>
                </div>

                {/* Stats + WhatsApp */}
                <div className="flex items-center gap-3 flex-shrink-0">
                  <div className="text-right space-y-1">
                    <div className="flex items-center justify-end gap-1.5">
                      <Calendar size={12} className="text-amber-500" />
                      <span className="text-sm font-bold text-gray-900 dark:text-white">
                        {c.appointmentCount}
                      </span>
                      <span className="text-xs text-gray-400">
                        {c.appointmentCount === 1 ? 'visita' : 'visitas'}
                      </span>
                    </div>
                    {c.lastVisit && (
                      <p className="text-xs text-gray-400">
                        Última: {format(new Date(c.lastVisit), 'dd/MM/yyyy', { locale: ptBR })}
                      </p>
                    )}
                  </div>
                  {c.phone ? (
                    <a
                      href={`https://wa.me/55${c.phone.replace(/\D/g, '')}?text=${encodeURIComponent(`Olá ${c.name}! Tudo bem? 😊`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Enviar mensagem no WhatsApp"
                      className="flex items-center justify-center w-10 h-10 rounded-xl bg-green-50 dark:bg-green-900/30 hover:bg-green-100 dark:hover:bg-green-900/50 text-green-600 dark:text-green-400 transition-colors flex-shrink-0">
                      <MessageCircle size={18} />
                    </a>
                  ) : (
                    <div title="Sem telefone cadastrado"
                      className="flex items-center justify-center w-10 h-10 rounded-xl bg-gray-100 dark:bg-gray-700 text-gray-300 dark:text-gray-600 flex-shrink-0 cursor-not-allowed">
                      <MessageCircle size={18} />
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Paginação */}
          {data?.pages > 1 && (
            <div className="flex items-center justify-center gap-3 mt-6">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-4 py-2 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-30 text-sm transition-colors">
                Anterior
              </button>
              <span className="text-sm text-gray-500 dark:text-gray-400">{page} / {data.pages}</span>
              <button
                onClick={() => setPage(p => Math.min(data.pages, p + 1))}
                disabled={page === data.pages}
                className="px-4 py-2 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-30 text-sm transition-colors">
                Próxima
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
