import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';

export function usePushNotifications() {
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [supported, setSupported] = useState(false);

  useEffect(() => {
    const ok = 'Notification' in window && 'serviceWorker' in navigator;
    setSupported(ok);
    if (ok) setPermission(Notification.permission);
  }, []);

  const registerSW = async () => {
    try {
      await navigator.serviceWorker.register('/sw.js');
    } catch (e) {
      console.error('SW registration failed:', e);
    }
  };

  const requestPermission = async (): Promise<boolean> => {
    if (!supported) {
      toast.error('Seu navegador não suporta notificações push.');
      return false;
    }
    try {
      await registerSW();
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result === 'granted') {
        toast.success('Notificações push ativadas! 🔔');
        // Envia uma notificação de teste
        new Notification('BarberShop ✂️', {
          body: 'Notificações ativadas com sucesso! Você será avisado sobre seus agendamentos.',
          icon: '/favicon.ico',
        });
        return true;
      } else {
        toast.error('Permissão de notificação negada.');
        return false;
      }
    } catch (e) {
      toast.error('Erro ao ativar notificações.');
      return false;
    }
  };

  const sendLocalNotification = (title: string, body: string, url?: string) => {
    if (permission !== 'granted') return;
    const n = new Notification(title, {
      body,
      icon: '/favicon.ico',
      tag: 'barbershop',
    });
    if (url) n.onclick = () => { window.focus(); window.location.href = url; };
  };

  return { permission, supported, requestPermission, sendLocalNotification };
}
