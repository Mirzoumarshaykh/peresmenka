// Сервис-воркер пересменки: системные push-уведомления (работают, когда сайт свёрнут/закрыт).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
// Pass-through fetch: нужен, чтобы приложение считалось устанавливаемым (PWA).
self.addEventListener('fetch', () => {});

self.addEventListener('push', event => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) {}
  const title = d.title || 'пересменка';
  const body = d.body || 'Новое уведомление';
  event.waitUntil(self.registration.showNotification(title, {
    body,
    tag: 'peresmenka-' + (d.taskId || Date.now()),
    renotify: true,
    data: { taskId: d.taskId || '' },
    requireInteraction: false
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = '/#tasks';
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) {
      if (c.url.indexOf(self.location.origin) === 0) { try { await c.focus(); } catch (e) {} return; }
    }
    return self.clients.openWindow(url);
  })());
});
