const ASSETS = [
  '/',
  '/index.html',
  '/register.html',
  '/dashboard.html',
  '/inventory.html',
  '/reader.html',
  '/reports.html',
  '/manifest.json'
];

const CACHE_NAME = 'eej-pwa-v14-login-fix';

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      // We try to cache, but if some fail, we don't abort the install?
      // Promise.allSettled is better but cache.addAll implies all.
      // We stick to addAll but reduced list to minimal critical files.
      return cache.addAll(ASSETS).catch(console.error);
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    Promise.all([
      caches.keys().then((keys) => {
        return Promise.all(
          keys.map((key) => {
            if (key !== CACHE_NAME) {
              console.log('SW: Clearing old cache', key);
              return caches.delete(key);
            }
          })
        );
      }),
      clients.claim()
    ])
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);

  // Network First for HTML pages (navigation) to insure fresh content
  if (req.mode === 'navigate' || url.pathname.endsWith('.html')) {
    event.respondWith(
      fetch(req)
        .then((networkRes) => {
          return caches.open(CACHE_NAME).then((cache) => {
            cache.put(req, networkRes.clone());
            return networkRes;
          });
        })
        .catch(() => caches.match(req)) // Fallback to cache offline
    );
  } else {
    // Cache First for other assets (images, css, js)
    event.respondWith(
      caches.match(req).then((cachedRes) => {
        return cachedRes || fetch(req).then((networkRes) => {
          return caches.open(CACHE_NAME).then((cache) => {
            cache.put(req, networkRes.clone());
            return networkRes;
          });
        });
      })
    );
  }
});
