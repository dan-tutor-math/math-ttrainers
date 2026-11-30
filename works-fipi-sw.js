/* Офлайн-копия конструктора и выбранных карточек. Сайт сначала получает свежие файлы. */
'use strict';
const root = new URL(self.registration.scope);
const prefix = 'mathh-works-fipi:' + root.pathname;
const marker = new URL('works-fipi-offline-selection', root);
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== root.origin || !url.pathname.startsWith(root.pathname)) return;
  const path = url.pathname.slice(root.pathname.length);
  if (!/^(?:works\.html|catalog-index\.json|cards\/index\.json|cards\/ege_base_n\d+\.json|cards\/img\/ege_base_n\d+\/[^/]+|fonts\/[^/]+|[^/]+\.(?:js|css))$/.test(path)) return;
  event.respondWith(fetch(request).catch(async error => {
    const meta = await caches.open(prefix);
    const selection = await meta.match(marker);
    if (!selection) throw error;
    const { name } = await selection.json();
    const saved = await caches.match(request, { cacheName: name, ignoreVary: true });
    if (saved) return saved;
    throw error;
  }));
});
