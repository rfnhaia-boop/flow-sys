// Service Worker — BarberShop Push Notifications + Offline Cache
const CACHE = 'barbershop-v2';
const STATIC = ['/','index.html','/manifest.json','/favicon.svg'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(STATIC)));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => clients.claim())
  );
});

self.addEventListener('fetch', e => {
  // Só cacheia GET de mesma origem; ignora API
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.pathname.startsWith('/api')) return;
  e.respondWith(
    caches.match(e.request).then(cached => {
      const network = fetch(e.request).then(res => {
        if (res.ok && url.origin === self.location.origin)
          caches.open(CACHE).then(c => c.put(e.request, res.clone()));
        return res;
      });
      return cached ?? network;
    })
  );
});

self.addEventListener('push', e => {
  const data = e.data?.json() ?? {};
  const title = data.title ?? 'BarberShop';
  const options = {
    body: data.body ?? 'Você tem uma notificação',
    icon: '/favicon.ico',
    badge: '/favicon.ico',
    tag: data.tag ?? 'barbershop',
    data: { url: data.url ?? '/' },
    actions: data.actions ?? [],
    vibrate: [200, 100, 200],
  };
  e.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = e.notification.data?.url ?? '/';
  e.waitUntil(
    clients.matchAll({ type: 'window' }).then(clientList => {
      for (const client of clientList) {
        if (client.url === url && 'focus' in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow(url);
    })
  );
});
