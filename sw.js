// Service worker بسيط: يجعل التطبيق قابلاً للتثبيت دون تخزين مؤقت للبيانات أو الواجهة البرمجية.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
