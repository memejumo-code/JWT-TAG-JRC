const CACHE = 'jwt-app-shell-v10';
const ASSETS = [
  './',
  './index.html',
  './login.html',
  './register.html',
  './member-dashboard.html',
  './ministry-leader.html',
  './super-admin.html',
  './projector-login.html',
  './manifest.webmanifest',
  './firebase-config.js',
  './music-director/song-library.html',
  './music-director/studio.html',
  './music-director/members.html',
  './music-director/audit.html',
  './music-director/projector.html',
  './music-director/remote-control.html',
  './music-director/computer-studio.html',
  './assets/css/computer-studio.css',
  './assets/js/computer-studio.js',
  './assets/css/jwt-cover-flow.css',
  './assets/js/jwt-cover-flow.js'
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
      .then(keys => Promise.all(keys.filter(key => key.startsWith('jwt-app-shell-') && key !== CACHE).map(key => caches.delete(key))))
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

  event.respondWith(
    caches.match(request).then(async cached => {
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response && response.ok) {
          const cache = await caches.open(CACHE);
          await cache.put(request, response.clone());
        }
        return response;
      } catch (error) {
        return cached || Response.error();
      }
    })
  );
});
