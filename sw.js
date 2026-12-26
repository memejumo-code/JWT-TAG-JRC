const CACHE = 'jwt-app-shell-v43';
const ASSETS = [
  './',
  './index.html',
  './login.html',
  './register.html',
  './app-signin.html',
  './member-dashboard.html',
  './guide.html',
  './song-proposals.html',
  './assets/css/jwt-update.css',
  './assets/js/jwt-update.js',
  './assets/css/jwt-proposals.css',
  './assets/js/jwt-proposals.js',
  './assistant.html',
  './assets/css/jwt-help.css',
  './assets/css/jwt-phone.css',
  './assets/js/jwt-phone.js',
  './assets/js/jwt-guide-data.js',
  './assets/js/jwt-arranger.js',
  './assets/js/jwt-ai.js',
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
  './assets/js/jwt-access.js',
  './assets/js/jwt-nav.js',
  './assets/js/jwt-lyrics.js',
  './assets/js/jwt-parts.js',
  './assets/js/jwt-app-map.js',
  './assets/js/jwt-parts-worker.js',
  './assets/css/jwt-nav.css',
  './assets/js/jwt-touch.js',
  './assets/js/jwt-full.js',
  './assets/js/jwt-place.js',
  './assets/js/jwt-live.js',
  './assets/audio/count-en.mp3',
  './assets/audio/count-sw.mp3',
  './assets/img/covers/emerald.webp',
  './assets/img/covers/forest-mist.webp',
  './assets/img/covers/golden-hour.webp',
  './assets/img/covers/sunset.webp',
  './assets/img/covers/blue.webp',
  './assets/img/covers/violet.webp',
  './assets/img/covers/rose.webp',
  './assets/img/covers/dark.webp',
  './assets/img/covers/mono.webp',
  './assets/img/covers/redemption.webp',
  './assets/img/covers/holiness.webp',
  './assets/img/covers/spirit.webp',
  './assets/img/covers/fire.webp',
  './assets/img/covers/crown.webp',
  './assets/img/covers/sword.webp',
  './assets/img/covers/victory.webp',
  './assets/img/covers/christmas.webp',
  './assets/fonts/cormorant.woff2',
  './assets/fonts/cinzel.woff2',
  './assets/fonts/fraunces.woff2',
  './assets/fonts/bodoni.woff2',
  './assets/fonts/marcellus.woff2',
  './assets/fonts/lora.woff2',
  './assets/fonts/vibes.woff2',
  './assets/fonts/josefin.woff2',
  './assets/js/jwt-shell.js',
  './assets/js/jwt-metronome.js',
  './assets/css/jwt-shell.css',
  './assets/js/jwt-bell.js',
  './assets/js/jwt-cover-flow.js',
  './assets/css/jwt-design-system.css',
  './assets/css/computer-studio.css',
  './assets/css/jwt-musician-studio.css',
  './assets/css/jwt-backup.css',
  './assets/js/computer-studio.js',
  './music-director/computer-studio.html',
  './assets/css/jwt-music.css',
  './assets/css/jwt-projector.css',
  './assets/js/jwt-music.js',
  './assets/js/jwt-score.js',
  './assets/js/jwt-dsp.js',
  './assets/js/jwt-practice.js',
  './assets/js/jwt-projector.js',
  './assets/vendor/vexflow.js',
  './assets/vendor/vexflow-leland.js',
  './assets/vendor/vexflow-petaluma.js',
  './assets/fonts/hand.woff2',
  './music-director/music-studio.html',
  './music-director/arrangement-desks.html',
  './music-director/key-detector.html',
  './music-director/projector.html',
  './manifest.webmanifest',
  './firebase-config.js',
  './music-director/song-library.html',
  './music-director/studio.html',
  './music-director/members.html',
  './music-director/development-monitor.html',
  './projector-login.html',
  './super-admin.html',
  './teacher-workspace.html',
  './points.html',
  './ministry-leader.html',
  './music-director/precision-pitch.html',
  './music-director/teacher-management.html',
  './music-director/musical-transcriber.html',
  './music-director/musical-transcriber-v2.html',
  './music-director/index.html',
  './music-director/ministry.html',
  './music-director/audit.html',
  './music-director/remote-control.html',
  './assets/icons/app/icon.svg',
  './assets/icons/app/icon-192.png',
  './assets/icons/app/icon-512.png',
  './assets/icons/app/favicon-48.png',
  './assets/icons/app/apple-touch-icon.png'
];

// Read only the newest store. A leftover older one must never answer for it.
const saved = async (...args) => (await caches.open(CACHE)).match(...args);

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(ASSETS.map(path => new Request(path, { cache: 'no-cache' }))))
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

  // The update list must always come from the website.
  if (url.pathname.endsWith('/app-update.txt')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then(async response => {
        if (response && response.ok) {
          const cache = await caches.open(CACHE);
          await cache.put(request, response.clone());
        }
        return response;
      }).catch(async () => {
        const exact = await saved(request);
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
  // 'no-cache' asks the site whether the file changed, so an old browser copy is never saved again.
  const refresh = (isAppAsset ? fetch(request, { cache: 'no-cache' }) : fetch(request)).then(async response => {
    if (response && response.ok) {
      const cache = await caches.open(CACHE);
      await cache.put(request, response.clone());
    }
    return response;
  });
  event.waitUntil(refresh.catch(() => {}));
  event.respondWith(saved(request).then(cached => cached || refresh).catch(() => Response.error()));
});
