// Service worker بسيط: يجعل التطبيق قابلاً للتثبيت دون تخزين مؤقت للبيانات أو الواجهة البرمجية.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});

// إشعارات FCM (رسائل data فقط): نعرض الإشعار هنا دون تحميل مكتبة Firebase
self.addEventListener('push', e => {
  let d = {}; try { const j = e.data.json(); d = j.data || j.notification || {}; } catch (_) {}
  e.waitUntil(self.registration.showNotification(d.title || 'همسة', { body: d.body || '', icon: '/icons/icon-192.png', badge: '/icons/favicon-32.png', dir: 'rtl', lang: 'ar' }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => l.length ? l[0].focus() : clients.openWindow('/')));
});
