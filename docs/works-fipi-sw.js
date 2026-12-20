// Обновление ранее установленного обработчика конструктора. Не очищаем локальные данные.
'use strict';
const base = new URL(self.registration.scope);
const offline = `<!doctype html><html lang="ru"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>Mathh · Нет связи</title>
<style>body{color-scheme:light dark;font:18px/1.5 system-ui,sans-serif;max-width:34em;margin:12vh auto;padding:0 6vw}</style>
<h1>Нет связи с Mathh</h1>
<p>Подключись к интернету и обнови эту страницу. Оставь вкладку с ответом открытой, пока он не появится у преподавателя.</p>
<p>Не очищай данные браузера.</p></html>`;
self.addEventListener('install', e => e.waitUntil(self.skipWaiting()));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const request = e.request, u = new URL(request.url);
  if (request.method !== 'GET' || u.origin !== base.origin || !u.pathname.startsWith(base.pathname)) return;
  if (request.mode !== 'navigate' || !/^(?:[a-z0-9_-]+\.html)?$/.test(u.pathname.slice(base.pathname.length))) return;
  e.respondWith(fetch(request, {cache:'no-store'}).catch(() => new Response(offline, {
    status:503,
    headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer',
      'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"}
  })));
});
