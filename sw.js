/* Service worker калькулятора мягких окон.
   Стратегия: сеть → кэш (network-first) для своих файлов: онлайн всегда свежая версия,
   без сети приложение открывается из кэша. Версия кэша меняется вместе с ?v= ассетов. */
const CACHE = 'soft-windows-v26';
const CORE = [
  './',
  './index.html',
  './styles.css?v=26',
  './app.js?v=26',
  './manifest.json',
  './favicon.svg',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png',
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(CORE))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(req)
      .then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then(hit => {
        if (hit) return hit;
        if (req.mode === 'navigate') return caches.match('./index.html');
        return new Response('Офлайн: файл не найден в кэше', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      }))
  );
});
