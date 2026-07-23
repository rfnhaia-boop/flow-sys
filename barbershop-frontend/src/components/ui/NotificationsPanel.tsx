import { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Bell, Check, Calendar, Star, User, Megaphone, X, ArrowRight, BellRing } from 'lucide-react';
import { api } from '../../api/client';
import { openAppointmentsPanel } from '../../utils/appointmentsPanelBus';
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
  AppointmentConfirmed:   <Calendar  size={14} className="text-emerald-400"  />,
  AppointmentReminder:    <Calendar  size={14} className="text-[#c9a35a]"  />,
  AppointmentCancelled:   <X         size={14} className="text-rose-400"    />,
  AppointmentRescheduled: <Calendar  size={14} className="text-blue-400"   />,
  NewReview:              <Star      size={14} className="text-amber-400"  />,
  NewFollower:            <User      size={14} className="text-purple-400" />,
  Promotional:            <Megaphone size={14} className="text-zinc-400"   />,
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
    if (!n.isRead) markRead.mutate(n.id);

    if (n.actionUrl === '/appointments' && openAppointmentsPanel()) {
      setOpen(false);
      return;
    }

    if (n.actionUrl) {
      setOpen(false);
      navigate(n.actionUrl);
    }
  };

  return (
    <div className="relative" ref={ref}>
      {/* Sino (sem bolinha de fundo, apenas ícone com contador) */}
      <button
        onClick={() => setOpen(o => !o)}
        className="w-9 h-9 flex items-center justify-center hover:bg-white/5 rounded-xl transition-all relative text-zinc-400 hover:text-white border-none"
        title="Notificações"
      >
        <Bell className="w-[18px] h-[18px]" />
        {unread > 0 && (
          <span className="absolute top-1 right-1 w-3.5 h-3.5 bg-rose-500 rounded-full text-white text-[8px] font-black flex items-center justify-center">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {/* Painel Dropdown - Liquid Glass Design */}
      {open && (
        <div 
          className="absolute right-0 top-12 w-80 sm:w-96 rounded-3xl shadow-2xl border backdrop-blur-xl z-50 overflow-hidden"
          style={{
            background: 'rgba(15, 15, 15, 0.85)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            boxShadow: '0 10px 40px -10px rgba(0,0,0,0.8)'
          }}
        >
          {/* Cabeçalho */}
          <div className="flex items-center justify-between px-4.5 py-4 border-b border-zinc-900 bg-white/2">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-zinc-200">Notificações</span>
              {unread > 0 && (
                <span className="bg-rose-500/10 border border-rose-500/20 text-rose-400 text-[8px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider">
                  {unread} Nova{unread > 1 ? 's' : ''}
                </span>
              )}
            </div>
            {unread > 0 && (
              <button
                onClick={markAllRead}
                className="text-[9px] font-black uppercase tracking-widest text-[#c9a35a] hover:underline flex items-center gap-1 bg-transparent border-none"
              >
                <Check size={10} /> Limpar
              </button>
            )}
          </div>

          {/* Lista */}
          <div className="max-h-[380px] overflow-y-auto divide-y divide-zinc-900/60" style={{ scrollbarWidth: 'none' }}>
            {notifications.length === 0 ? (
              <div className="text-center py-12 text-zinc-500">
                <BellRing className="w-8 h-8 mx-auto mb-3 opacity-20 text-[#c9a35a]" />
                <p className="text-xs font-black uppercase tracking-wider">Tudo em dia!</p>
                <p className="text-[10px] mt-1 text-zinc-650">Nenhuma notificação nova no momento.</p>
              </div>
            ) : (
              notifications.map(n => (
                <div
                  key={n.id}
                  onClick={() => handleClick(n)}
                  className={`flex gap-3 px-4.5 py-4 transition-colors group relative ${n.actionUrl ? 'cursor-pointer hover:bg-white/3' : ''} ${!n.isRead ? 'bg-[#c9a35a]/5' : ''}`}
                >
                  {/* Ícone */}
                  <div className="mt-0.5 flex-shrink-0 w-8 h-8 bg-zinc-900 border border-zinc-800 rounded-xl flex items-center justify-center">
                    {TYPE_ICON[n.type] ?? <Bell size={13} className="text-zinc-400" />}
                  </div>

                  {/* Conteúdo */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className={`text-xs leading-snug uppercase tracking-wide ${!n.isRead ? 'font-black text-white' : 'font-bold text-zinc-300'}`}>
                        {n.title}
                      </p>
                      {!n.isRead && (
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500 flex-shrink-0 mt-1.5" />
                      )}
                    </div>

                    <p className="text-[11px] text-zinc-450 mt-1 leading-relaxed">
                      {n.message}
                    </p>

                    <div className="flex items-center justify-between mt-2.5">
                      <span className="text-[9px] font-bold text-zinc-600">
                        {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true, locale: ptBR })}
                      </span>

                      {/* Ação */}
                      {n.actionUrl && (
                        <span className="text-[9px] font-black uppercase tracking-widest text-[#c9a35a] flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                          {ACTION_LABEL[n.actionUrl] ?? 'Ver'}
                          <ArrowRight size={10} />
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Rodapé */}
          {notifications.length > 0 && (
            <div className="border-t border-zinc-900 px-4.5 py-3.5 text-center bg-white/1">
              <span className="text-[9px] font-black uppercase tracking-widest text-zinc-550">
                {notifications.length} Notificação{notifications.length > 1 ? 'ões' : ''} no total
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
