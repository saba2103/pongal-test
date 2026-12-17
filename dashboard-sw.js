// Minimal network-passthrough service worker scoped strictly to /dashboard
// Enables native 1-tap PWA installation on Android without caching stale dashboard data.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request));
});
