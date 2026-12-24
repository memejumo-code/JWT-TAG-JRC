const CACHE = 'jwt-app-shell-v11';
const ASSETS = [
  './',
  './index.html',
  './login.html',
  './register.html',
  './member-dashboard.html',
  './personal-rehearsal.html',
  './general-rehearsal.html',
  './voice-development.html',
  './bible-library.html',
  './bible-library.js',
  './assets/css/jwt-sanctuary.css',
  './assets/css/jwt-cover-flow.css',
  './assets/css/jwt-scenic-glass.css',
  './assets/css/jwt-product-foundation.css',
  './assets/css/jwt-scenes.css',
  './assets/css/jwt-skin.css',
  './assets/img/scenes/emerald.webp',
  './assets/icons/jwt-icons.svg',
  './assets/fonts/playfair.woff2',
  './assets/fonts/manrope.woff2',
  './assets/fonts/inter.woff2',
  './assets/js/jwt-theme.js',
  './assets/js/jwt-bell.js',
  './assets/js/jwt-cover-flow.js',
  './assets/css/jwt-design-system.css',
  './assets/css/computer-studio.css',
  './assets/css/jwt-musician-studio.css',
  './assets/css/jwt-backup.css',
  './assets/js/computer-studio.js',
  './music-director/computer-studio.html',
  './manifest.webmanifest',
  './firebase-config.js',
  './music-director/song-library.html',
  './music-director/studio.html',
  './music-director/members.html',
  './music-director/development-monitor.html'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

async function cachedAppPage(requestUrl) {
  const cache = await caches.open(CACHE);
  const path = new URL(requestUrl).pathname;
  const keys = await cache.keys();
  const match = keys.find(key => new URL(key.url).pathname === path);
  return match ? cache.match(match) : undefined;
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  const isAppAsset = url.origin === self.location.origin;
  const isFirebaseSdk = url.origin === 'https://www.gstatic.com';
  if (!isAppAsset && !isFirebaseSdk) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then(async response => {
        if (response && response.ok) {
          const cache = await caches.open(CACHE);
          await cache.put(request, response.clone());
        }
        return response;
      }).catch(async () => {
        const exact = await caches.match(request);
        if (exact) return exact;
        const byPath = await cachedAppPage(request.url);
        if (byPath) return byPath;
        return new Response('JWT page is not available offline yet. Connect to the internet and open this page once.', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
      })
    );
    return;
  }

  // Serve the saved copy at once, then refresh it in the background so new
  // designs reach every device on the next visit instead of being frozen.
  const refresh = fetch(request).then(async response => {
    if (response && response.ok) {
      const cache = await caches.open(CACHE);
      await cache.put(request, response.clone());
    }
    return response;
  });
  event.waitUntil(refresh.catch(() => {}));
  event.respondWith(caches.match(request).then(cached => cached || refresh).catch(() => Response.error()));
});
