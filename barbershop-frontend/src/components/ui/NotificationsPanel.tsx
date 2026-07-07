import { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Bell, Check, Calendar, Star, User, Megaphone, X, ArrowRight } from 'lucide-react';
import { api } from '../../api/client';
import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  actionUrl?: string;
  createdAt: string;
}

const TYPE_ICON: Record<string, React.ReactNode> = {
  AppointmentConfirmed:   <Calendar  size={14} className="text-green-500"  />,
  AppointmentReminder:    <Calendar  size={14} className="text-amber-500"  />,
  AppointmentCancelled:   <X         size={14} className="text-red-500"    />,
  AppointmentRescheduled: <Calendar  size={14} className="text-blue-500"   />,
  NewReview:              <Star      size={14} className="text-amber-400"  />,
  NewFollower:            <User      size={14} className="text-purple-500" />,
  Promotional:            <Megaphone size={14} className="text-gray-400"   />,
};

const ACTION_LABEL: Record<string, string> = {
  '/agenda':       'Ver Agenda',
  '/appointments': 'Ver Agendamentos',
  '/dashboard':    'Ver Dashboard',
};

export function NotificationsPanel() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const qc = useQueryClient();

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const { data: notifications = [] } = useQuery<Notification[]>({
    queryKey: ['notifications'],
    queryFn: () => api.get('/users/notifications').then(r => r.data),
    refetchInterval: 30000,
  });

  const unread = notifications.filter(n => !n.isRead).length;

  const markRead = useMutation({
    mutationFn: (id: string) => api.put(`/users/notifications/${id}/read`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const markAllRead = async () => {
    await Promise.all(
      notifications.filter(n => !n.isRead).map(n => api.put(`/users/notifications/${n.id}/read`))
    );
    qc.invalidateQueries({ queryKey: ['notifications'] });
  };

  const handleClick = (n: Notification) => {
    // Marca como lida
    if (!n.isRead) markRead.mutate(n.id);

    // Navega para o destino
    if (n.actionUrl) {
      setOpen(false);
      navigate(n.actionUrl);
    }
  };

  return (
    <div className="relative" ref={ref}>
      {/* Botão sino */}
      <button
        onClick={() => setOpen(o => !o)}
        className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors relative"
        title="Notificações"
      >
        <Bell className="w-5 h-5 text-gray-600 dark:text-gray-300" />
        {unread > 0 && (
          <span className="absolute top-1 right-1 min-w-[16px] h-4 bg-red-500 rounded-full text-white text-[10px] font-bold flex items-center justify-center px-0.5">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {/* Painel dropdown */}
      {open && (
        <div className="absolute right-0 top-12 w-80 sm:w-96 bg-white dark:bg-gray-800 rounded-2xl shadow-2xl border border-gray-100 dark:border-gray-700 z-50 overflow-hidden">

          {/* Cabeçalho */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 dark:border-gray-700">
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-gray-900 dark:text-white text-sm">Notificações</h3>
              {unread > 0 && (
                <span className="bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 text-xs font-bold px-1.5 py-0.5 rounded-full">
                  {unread} nova{unread > 1 ? 's' : ''}
                </span>
              )}
            </div>
            {unread > 0 && (
              <button
                onClick={markAllRead}
                className="text-xs text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1"
              >
                <Check size={11} /> Marcar todas como lidas
              </button>
            )}
          </div>

          {/* Lista */}
          <div className="max-h-[420px] overflow-y-auto divide-y divide-gray-50 dark:divide-gray-700">
            {notifications.length === 0 ? (
              <div className="text-center py-12 text-gray-400">
                <Bell className="w-10 h-10 mx-auto mb-3 opacity-20" />
                <p className="text-sm font-medium">Nenhuma notificação</p>
                <p className="text-xs mt-1 opacity-70">Você está em dia!</p>
              </div>
            ) : (
              notifications.map(n => (
                <div
                  key={n.id}
                  onClick={() => handleClick(n)}
                  className={`flex gap-3 px-4 py-3.5 transition-colors group ${n.actionUrl ? 'cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700' : ''} ${!n.isRead ? 'bg-amber-50/60 dark:bg-amber-900/10' : ''}`}
                >
                  {/* Ícone do tipo */}
                  <div className="mt-0.5 flex-shrink-0 w-7 h-7 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center">
                    {TYPE_ICON[n.type] ?? <Bell size={13} className="text-gray-400" />}
                  </div>

                  {/* Conteúdo */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className={`text-sm leading-snug ${!n.isRead ? 'font-semibold text-gray-900 dark:text-white' : 'font-medium text-gray-700 dark:text-gray-300'}`}>
                        {n.title}
                      </p>
                      {!n.isRead && (
                        <div className="w-2 h-2 rounded-full bg-amber-500 flex-shrink-0 mt-1.5" />
                      )}
                    </div>

                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 leading-relaxed line-clamp-2">
                      {n.message}
                    </p>

                    <div className="flex items-center justify-between mt-1.5">
                      <p className="text-xs text-gray-400">
                        {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true, locale: ptBR })}
                      </p>

                      {/* Botão de ação */}
                      {n.actionUrl && (
                        <span className="text-xs font-medium text-amber-600 dark:text-amber-400 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                          {ACTION_LABEL[n.actionUrl] ?? 'Ver'}
                          <ArrowRight size={11} />
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Rodapé — ver todas */}
          {notifications.length > 0 && (
            <div className="border-t border-gray-100 dark:border-gray-700 px-4 py-2.5">
              <button
                onClick={() => { setOpen(false); }}
                className="text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors w-full text-center"
              >
                {notifications.length} notificação{notifications.length > 1 ? 'ões' : ''} no total
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
