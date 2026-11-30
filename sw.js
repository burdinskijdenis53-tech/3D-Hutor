// Хутор 3D — Service Worker
const VERSION = 'hutor3d-v1';
const CORE = `core-${VERSION}`;
const RUNTIME = `runtime-${VERSION}`;

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'
];

// Установка — кэшируем ядро
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CORE).then(cache =>
      // addAll падает, если хоть один ресурс не загрузился — грузим по одному
      Promise.all(
        CORE_ASSETS.map(url =>
          cache.add(url).catch(err => console.warn('[SW] skip', url, err))
        )
      )
    ).then(() => self.skipWaiting())
  );
});

// Активация — чистим старые версии
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(k => k !== CORE && k !== RUNTIME)
          .map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

// Fetch — стратегии
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Навигация (index.html) — network-first с фолбэком на кэш
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then(res => {
          const copy = res.clone();
          caches.open(RUNTIME).then(c => c.put(req, copy));
          return res;
        })
        .catch(() => caches.match('./index.html').then(r => r || caches.match('./')))
    );
    return;
  }

  // CDN three.js — cache-first (не меняется по версии)
  if (url.hostname === 'cdnjs.cloudflare.com') {
    e.respondWith(
      caches.match(req).then(hit => {
        if (hit) return hit;
        return fetch(req).then(res => {
          const copy = res.clone();
          caches.open(CORE).then(c => c.put(req, copy));
          return res;
        }).catch(() => hit);
      })
    );
    return;
  }

  // Свои ресурсы — stale-while-revalidate
  if (url.origin === location.origin) {
    e.respondWith(
      caches.match(req).then(hit => {
        const fetched = fetch(req)
          .then(res => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(RUNTIME).then(c => c.put(req, copy));
            }
            return res;
          })
          .catch(() => hit);
        return hit || fetched;
      })
    );
    return;
  }

  // Всё остальное — просто из сети
});

// Сообщение от страницы: принудительное обновление
self.addEventListener('message', e => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
});
